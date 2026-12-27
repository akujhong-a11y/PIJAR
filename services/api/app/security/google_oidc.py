from base64 import urlsafe_b64encode
from dataclasses import dataclass
from hashlib import sha256
from hmac import compare_digest
from time import sleep
from urllib.parse import urlencode

import httpx
import jwt

from app.core.config import Settings

AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
JWKS = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = ("https://accounts.google.com", "accounts.google.com")


class InvalidIdentity(Exception):
    pass


@dataclass(frozen=True)
class GoogleIdentity:
    subject: str
    email: str
    name: str


class GoogleOIDC:
    def __init__(self, settings: Settings, http: httpx.Client | None = None, keys: jwt.PyJWKClient | None = None):
        self.settings = settings
        self.http = http if http is not None else httpx.Client(timeout=4, follow_redirects=False)
        self.keys = keys if keys is not None else jwt.PyJWKClient(JWKS, timeout=4)

    def authorization_url(self, state: str, nonce: str, verifier: str) -> str:
        challenge = urlsafe_b64encode(sha256(verifier.encode("ascii")).digest()).decode().rstrip("=")
        query = urlencode({
            "client_id": self.settings.google_client_id,
            "redirect_uri": self.settings.oauth_callback_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "prompt": "select_account",
            "state": state,
            "nonce": nonce,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        })
        return f"{AUTHORIZE}?{query}"

    def authenticate(self, code: str, verifier: str, nonce: str) -> GoogleIdentity:
        try:
            response = self.http.post(TOKEN, data={
                "client_id": self.settings.google_client_id,
                "client_secret": self.settings.google_client_secret.get_secret_value(),
                "redirect_uri": self.settings.oauth_callback_uri,
                "grant_type": "authorization_code",
                "code": code,
                "code_verifier": verifier,
            })
            response.raise_for_status()
            payload = response.json()
            token = payload.get("id_token") if isinstance(payload, dict) else None
            if not isinstance(token, str) or not 0 < len(token) <= 16384:
                raise InvalidIdentity("provider_id_token_missing")
            key = self.keys.get_signing_key_from_jwt(token)
            validation = {
                "algorithms": ["RS256"],
                "audience": self.settings.google_client_id,
                "issuer": ISSUERS,
                "options": {
                    "require": ["sub", "iss", "aud", "exp", "iat", "nonce", "email", "email_verified"],
                    "strict_aud": True,
                },
            }
            try:
                claims = jwt.decode(token, key.key, **validation)
            except jwt.ImmatureSignatureError:
                # Wait for a small issuer clock lead without adding claim leeway.
                sleep(1)
                claims = jwt.decode(token, key.key, **validation)
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            reason = "provider_unavailable" if status >= 500 or status == 429 else "provider_exchange_rejected"
            raise InvalidIdentity(reason) from None
        except httpx.RequestError:
            raise InvalidIdentity("provider_unavailable") from None
        except (ValueError, jwt.PyJWTError):
            raise InvalidIdentity("provider_id_token_invalid") from None

        received_nonce = claims["nonce"]
        email = claims["email"]
        subject = claims["sub"]
        if (
            not isinstance(received_nonce, str)
            or not compare_digest(received_nonce.encode(), nonce.encode())
            or claims["email_verified"] is not True
            or not isinstance(email, str) or not 3 <= len(email) <= 320 or "@" not in email
            or not isinstance(subject, str) or not 0 < len(subject) <= 255
        ):
            raise InvalidIdentity("provider_claims_invalid")
        name = claims.get("name")
        display_name = name.strip()[:160] if isinstance(name, str) else ""
        return GoogleIdentity(subject, email.strip().lower(), display_name or "Pengguna PIJAR")

    def close(self) -> None:
        self.http.close()
