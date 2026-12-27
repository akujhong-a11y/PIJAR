"""Controlled Google protocol fixtures against an isolated real PostgreSQL and Redis."""

from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from os import environ
from pathlib import Path
from secrets import token_hex, token_urlsafe
from urllib.parse import parse_qs, urlsplit
from uuid import UUID, uuid4

import httpx
import jwt
import pytest
from alembic import command
from alembic.config import Config
from cryptography.hazmat.primitives.asymmetric import rsa
from pydantic import SecretStr
from sqlalchemy import select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import DatabaseSettings, Settings
from app.core.database import make_engine
from app.main import create_app
from app.manage import bootstrap_superadmin, create_organization
from app.models.identity import AuditLog, Organization, OrganizationMember, User, WebSession
from app.security.google_oidc import AUTHORIZE, TOKEN, GoogleOIDC
from app.security.web_session import now_utc, token_digest
from app.services.membership import set_membership

pytestmark = [pytest.mark.anyio, pytest.mark.skipif(
    environ.get("POSTGRES_HOST") != "postgres-auth-test", reason="Use the isolated phase02-tests service"
)]


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture(scope="module")
def database_admin():
    original = DatabaseSettings()
    assert original.postgres_host == "postgres-auth-test" and original.postgres_db == "pijar_phase02_test"
    user = environ["PIJAR_TEST_POSTGRES_USER"]
    password = environ["PIJAR_TEST_POSTGRES_PASSWORD"]
    admin = make_engine(original.model_copy(update={"postgres_user": user, "postgres_password": SecretStr(password)}))
    with admin.connect() as connection:
        assert connection.scalar(text("SELECT current_database()")) == "pijar_phase02_test"
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("POSTGRES_USER", user)
        patch.setenv("POSTGRES_PASSWORD", password)
        command.upgrade(config, "head")
        with admin.connect() as connection:
            assert connection.scalar(text("SELECT version_num FROM alembic_version")) == "0002_identity_and_rbac"
            assert connection.scalar(text("SELECT to_regclass('public.sessions') IS NOT NULL"))
        command.downgrade(config, "0001_enable_pgvector")
        with admin.connect() as connection:
            assert connection.scalar(text("SELECT to_regclass('public.sessions') IS NULL"))
            assert connection.scalar(text("SELECT '[1,2]'::vector::text")) == "[1,2]"
        command.upgrade(config, "head")
    yield admin
    admin.dispose()


@pytest.fixture(scope="module")
def signing_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


class ProviderFixture:
    def __init__(self, signing_key, settings: Settings):
        self.key = signing_key
        self.settings = settings
        self.claims: dict = {}
        self.exchange: list[dict[str, list[str]]] = []
        self.wrong_key = None
        self.exchange_status = 200
        jwk = jwt.algorithms.RSAAlgorithm.to_jwk(signing_key.public_key(), as_dict=True)
        jwk.update(kid="phase02-fixture", use="sig", alg="RS256")

        class Keys(jwt.PyJWKClient):
            def fetch_data(self):
                return {"keys": [jwk]}

        http = httpx.Client(transport=httpx.MockTransport(self.exchange_code), timeout=2)
        self.provider = GoogleOIDC(settings, http=http, keys=Keys("https://invalid.example.test/keys"))

    def exchange_code(self, request: httpx.Request) -> httpx.Response:
        assert request.method == "POST" and str(request.url) == TOKEN
        fields = parse_qs(request.content.decode())
        self.exchange.append(fields)
        assert fields["client_id"] == [self.settings.google_client_id]
        assert fields["client_secret"] == [self.settings.google_client_secret.get_secret_value()]
        assert fields["redirect_uri"] == [self.settings.oauth_callback_uri]
        assert fields["grant_type"] == ["authorization_code"]
        if self.exchange_status != 200:
            return httpx.Response(self.exchange_status, json={"error": "synthetic-provider-error"})
        token = jwt.encode(self.claims, self.wrong_key or self.key, algorithm="RS256", headers={"kid": "phase02-fixture"})
        return httpx.Response(200, json={"id_token": token})


@asynccontextmanager
async def auth_client(signing_key, *, secure=False, rate=30):
    settings = Settings(
        web_base_url="https://pijar.example.test" if secure else "http://localhost:3100",
        google_client_id="phase02-fixture.apps.googleusercontent.com",
        google_client_secret=token_urlsafe(24), auth_rate_limit=rate,
    )
    fixture = ProviderFixture(signing_key, settings)
    app = create_app(settings, oidc=fixture.provider)
    # Unique fixture peers isolate rate counters from other tests and the development stack.
    address = str(UUID(hex=uuid4().hex))
    async with app.router.lifespan_context(app), httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app, client=(address, 10000)), base_url=settings.web_base_url
    ) as client:
        yield client, fixture


async def begin(client, destination="/profile"):
    params = {"next": destination} if destination is not None else None
    result = await client.get("/api/v1/auth/google", params=params)
    assert result.status_code == 303
    locator = urlsplit(result.headers["location"])
    assert f"{locator.scheme}://{locator.netloc}{locator.path}" == AUTHORIZE
    fields = parse_qs(locator.query)
    assert fields["response_type"] == ["code"]
    assert fields["scope"] == ["openid email profile"]
    assert fields["prompt"] == ["select_account"]
    assert fields["code_challenge_method"] == ["S256"]
    assert len(fields["code_challenge"][0]) == 43
    assert result.headers["cache-control"] == "no-store"
    return fields, result


async def callback(client, fixture, fields, subject, *, email=None, overrides=None):
    now = int(now_utc().timestamp())
    fixture.claims = {"sub": subject, "iss": "https://accounts.google.com", "aud": fixture.settings.google_client_id,
                      "iat": now - 10, "exp": now + 300, "nonce": fields["nonce"][0], "email_verified": True,
                      "email": email or f"{subject}@example.test", "name": "Synthetic PIJAR Account"}
    fixture.claims.update(overrides or {})
    return await client.get("/api/v1/auth/google/callback", params={"state": fields["state"][0], "code": "fixture-code"})


async def login(client, fixture, subject, destination="/profile", *, expected_destination=None):
    fields, _ = await begin(client, destination)
    result = await callback(client, fixture, fields, subject)
    assert result.headers["location"] == (expected_destination or destination)
    profile = await client.get("/api/v1/auth/me")
    assert profile.status_code == 200, profile.text
    return profile.json()


async def test_valid_oidc_session_rotation_cookie_and_logout(database_admin, signing_key):
    from base64 import urlsafe_b64encode
    from hashlib import sha256

    async with auth_client(signing_key, secure=True) as (client, fixture):
        assert (await client.get("/api/v1/auth/me")).status_code == 401
        subject = f"client-{token_hex(5)}"
        client.cookies.set("__Host-pijar_session", token_urlsafe(32), domain="pijar.example.test", path="/")
        fields, start = await begin(client, "https://malicious.example.test")
        state_cookie = start.headers["set-cookie"].lower()
        assert all(x in state_cookie for x in ("__host-pijar_flow=", "httponly", "secure", "samesite=lax", "path=/"))
        invalid = await client.get("/api/v1/auth/google/callback", params={"state": "wrong", "code": "fixture-code"})
        assert invalid.headers["location"] == "/login?error=restart" and not fixture.exchange
        response = await callback(client, fixture, fields, subject)
        assert response.headers["location"] == "/client"
        cookies = response.headers.get_list("set-cookie")
        assert any(cookie.startswith("__Host-pijar_session=") and "HttpOnly" in cookie and "Secure" in cookie for cookie in cookies)
        verifier = fixture.exchange[0]["code_verifier"][0]
        assert urlsafe_b64encode(sha256(verifier.encode()).digest()).decode().rstrip("=") == fields["code_challenge"][0]
        replay = await callback(client, fixture, fields, subject)
        assert replay.headers["location"] == "/login?error=restart" and len(fixture.exchange) == 1
        first = client.cookies.get("__Host-pijar_session")
        profile = (await client.get("/api/v1/auth/me")).json()
        assert profile["role"] == "CLIENT" and profile["organizations"] == []
        assert "token" not in profile and "provider_subject" not in profile
        second = await login(client, fixture, subject)
        assert second["id"] == profile["id"] and client.cookies.get("__Host-pijar_session") != first
        with Session(database_admin) as db:
            old = db.scalar(select(WebSession).where(WebSession.token_digest == token_digest(first)))
            assert old.revoked_at is not None and old.token_digest != first
        for origin in (None, "https://other.example.test"):
            headers = {"Origin": origin} if origin else {}
            assert (await client.post("/api/v1/auth/logout", headers=headers)).status_code == 403
        assert (await client.get("/api/v1/auth/me")).status_code == 200
        response = await client.post("/api/v1/auth/logout", headers={"Origin": fixture.settings.web_base_url})
        assert response.status_code == 204 and "Max-Age=0" in response.headers["set-cookie"]
        assert (await client.get("/api/v1/auth/me")).status_code == 401


async def check_login_redirects_by_current_grants(signing_key, owner_sub, admin_sub, client_sub, org_id):
    async with auth_client(signing_key) as (browser, provider):
        assert (await browser.get("/api/v1/auth/navigation")).status_code == 401
        client = await login(browser, provider, client_sub, None, expected_destination="/client")
        client_session = browser.cookies.get("pijar_session")
        assert (await browser.get("/api/v1/auth/navigation")).json() == {"home": "/client"}

        await login(browser, provider, owner_sub, None, expected_destination="/superadmin")
        assert (await browser.get("/api/v1/auth/navigation")).json() == {"home": "/superadmin"}
        assert (await browser.get("/api/v1/auth/me", headers={
            "Cookie": f"pijar_session={client_session}"
        })).status_code == 401
        await login(browser, provider, owner_sub, "/admin")
        owner_session = browser.cookies.get("pijar_session")

        await login(browser, provider, admin_sub, None, expected_destination="/admin")
        navigation = await browser.get("/api/v1/auth/navigation")
        assert navigation.json() == {"home": "/admin"}
        assert "set-cookie" not in navigation.headers
        assert (await browser.get("/api/v1/auth/me", headers={
            "Cookie": f"pijar_session={owner_session}"
        })).status_code == 401
        assert (await browser.get("/api/v1/auth/portals/superadmin")).status_code == 403
        await login(browser, provider, admin_sub, "/superadmin", expected_destination="/admin")
        await login(browser, provider, admin_sub, "/client")
        await login(browser, provider, admin_sub, "/status", expected_destination="/admin")

        assert (await login(browser, provider, client_sub, "/admin", expected_destination="/client"))["id"] == client["id"]
        for portal in ("admin", "superadmin"):
            assert (await browser.get(f"/api/v1/auth/portals/{portal}")).status_code == 403
        assert (await browser.get(f"/api/v1/auth/organizations/{org_id}")).status_code == 403
        assert (await browser.post("/api/v1/auth/logout", headers={
            "Origin": provider.settings.web_base_url
        })).status_code == 204
        assert (await browser.get("/api/v1/auth/portals/client")).status_code == 401
        assert (await browser.get("/api/v1/auth/navigation")).status_code == 401
        assert (await login(browser, provider, client_sub, None, expected_destination="/client"))["id"] == client["id"]



@pytest.mark.parametrize(
    ("issued_offset", "expiry_offset", "not_before_offset", "destination"),
    [
        (0, 300, None, "/profile"),
        (5, 300, None, "/login?error=google"),
        (0, 0, None, "/login?error=google"),
        (-10, 300, 5, "/login?error=google"),
    ],
    ids=["subsecond-iat-skew", "future-iat", "expires-during-retry", "future-nbf"],
)
async def test_clock_retry_revalidates_google_token(
    database_admin, signing_key, monkeypatch, issued_offset, expiry_offset, not_before_offset, destination
):
    reference_second = int(now_utc().timestamp())
    verification_time = reference_second - 0.238
    waits = []

    class VerificationClock:
        @staticmethod
        def now(tz=None):
            return datetime.fromtimestamp(verification_time, tz)

    def advance_clock(seconds):
        nonlocal verification_time
        waits.append(seconds)
        verification_time += seconds

    monkeypatch.setattr(jwt.api_jwt, "datetime", VerificationClock)
    monkeypatch.setattr("app.security.google_oidc.sleep", advance_clock)

    async with auth_client(signing_key) as (client, fixture):
        fields, _ = await begin(client)
        overrides = {"iat": reference_second + issued_offset, "exp": reference_second + expiry_offset}
        if not_before_offset is not None:
            overrides["nbf"] = reference_second + not_before_offset
        result = await callback(client, fixture, fields, f"clock-{token_hex(6)}", overrides=overrides)
        assert result.headers["location"] == destination
        assert waits == [1] and len(fixture.exchange) == 1
        expected_status = 200 if destination == "/profile" else 401
        assert (await client.get("/api/v1/auth/me")).status_code == expected_status


async def test_google_exchange_failure_has_safe_audit_reason(database_admin, signing_key):
    async with auth_client(signing_key) as (client, fixture):
        for status, reason in [(400, "provider_exchange_rejected"), (503, "provider_unavailable")]:
            fixture.exchange_status = status
            fields, _ = await begin(client)
            result = await callback(client, fixture, fields, "synthetic")
            assert result.headers["location"] == "/login?error=google"
            assert (await client.get("/api/v1/auth/me")).status_code == 401
            with Session(database_admin) as db:
                event = db.scalar(select(AuditLog).where(AuditLog.request_id == result.headers["x-request-id"]))
                assert (event.action, event.reason, event.actor_id) == ("login.failure", reason, None)


@pytest.mark.parametrize("variant", ["nonce", "audience", "issuer", "expiry", "unverified", "signature"])
async def test_reject_invalid_google_identity(database_admin, signing_key, variant):
    async with auth_client(signing_key) as (client, fixture):
        fields, _ = await begin(client)
        overrides = {"nonce": {"nonce": "wrong"}, "audience": {"aud": "wrong"}, "issuer": {"iss": "wrong"},
                     "expiry": {"exp": int(now_utc().timestamp()) - 1}, "unverified": {"email_verified": False}}
        if variant == "signature":
            fixture.wrong_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        response = await callback(client, fixture, fields, f"invalid-{token_hex(5)}", overrides=overrides.get(variant))
        assert response.headers["location"] == "/login?error=google"
        assert (await client.get("/api/v1/auth/me")).status_code == 401


async def test_provider_subject_prevents_email_linking_and_session_expiry(database_admin, signing_key):
    async with auth_client(signing_key) as (client, fixture):
        subject = f"original-{token_hex(5)}"
        original = await login(client, fixture, subject)
        fields, _ = await begin(client)
        collision = await callback(client, fixture, fields, f"other-{token_hex(5)}", email=original["email"])
        assert collision.headers["location"] == "/login?error=google"
        assert (await client.get("/api/v1/auth/me")).json()["id"] == original["id"]
        first = client.cookies.get("pijar_session")
        with Session(database_admin) as db, db.begin():
            now = now_utc()
            db.execute(update(WebSession).where(WebSession.token_digest == token_digest(first))
                       .values(created_at=now - timedelta(minutes=5), expires_at=now - timedelta(seconds=1)))
        assert (await client.get("/api/v1/auth/me")).status_code == 401
        await login(client, fixture, subject)
        other = client.cookies.get("pijar_session")
        client.cookies.clear()
        await login(client, fixture, subject)
        result = await client.post("/api/v1/auth/sessions/revoke", headers={"Origin": fixture.settings.web_base_url})
        assert result.status_code == 204
        assert (await client.get("/api/v1/auth/me", headers={"Cookie": f"pijar_session={other}"})).status_code == 401


async def test_role_matrix_and_two_tenants(database_admin, signing_key):
    async with auth_client(signing_key) as (owner, owner_oidc), auth_client(signing_key) as (admin, admin_oidc), auth_client(signing_key) as (other, other_oidc):
        owner_sub, admin_sub, other_sub = (f"role-{token_hex(6)}" for _ in range(3))
        owner_id = UUID((await login(owner, owner_oidc, owner_sub))["id"])
        admin_id = UUID((await login(admin, admin_oidc, admin_sub))["id"])
        other_id = UUID((await login(other, other_oidc, other_sub))["id"])
        assert (await admin.get("/api/v1/auth/portals/client")).status_code == 200
        assert (await admin.get("/api/v1/auth/portals/admin")).status_code == 403
        assert (await admin.get("/api/v1/auth/portals/superadmin")).status_code == 403

        with Session(database_admin) as db, db.begin():
            assert bootstrap_superadmin(db, owner_id)
            assert not bootstrap_superadmin(db, owner_id)
            with pytest.raises(ValueError):
                bootstrap_superadmin(db, admin_id)
            org_a = create_organization(db, f"test-a-{token_hex(4)}", "Fixture organization A")
            org_b = create_organization(db, f"test-b-{token_hex(4)}", "Fixture organization B")
            set_membership(db, org_b, owner_id, "ADMIN", "active")
        assert (await owner.get("/api/v1/auth/me")).status_code == 401
        assert (await login(owner, owner_oidc, owner_sub))["role"] == "SUPERADMIN"
        owner_portal = await owner.get("/api/v1/auth/portals/superadmin")
        assert owner_portal.status_code == 200
        assert set(owner_portal.json()["permissions"]) == {
            "profile:read", "portal:superadmin", "platform:accounts:manage", "platform:roles:manage",
        }
        owner_origin = {"Origin": owner_oidc.settings.web_base_url}
        member_a = f"/api/v1/auth/organizations/{org_a}/members/{admin_id}"
        member_b = f"/api/v1/auth/organizations/{org_b}/members/{other_id}"
        assert (await owner.put(member_a, headers=owner_origin, json={"role": "SUPERADMIN", "status": "active"})).status_code == 422
        assert (await owner.put(member_a, headers=owner_origin, json={"role": "ADMIN", "status": "active", "org_id": str(org_b)})).status_code == 422
        assert (await owner.put(member_a, headers=owner_origin, json={"role": "ADMIN", "status": "active"})).status_code == 204
        assert (await owner.put(member_b, headers=owner_origin, json={"role": "CLIENT", "status": "active"})).status_code == 204
        assert (await admin.get("/api/v1/auth/me")).status_code == 401
        await login(admin, admin_oidc, admin_sub)
        admin_portal = await admin.get("/api/v1/auth/portals/admin")
        assert admin_portal.status_code == 200
        assert admin_portal.json()["role"] == "CLIENT"
        assert not any(permission.startswith("platform:") for permission in admin_portal.json()["permissions"])
        assert (await admin.get("/api/v1/auth/portals/superadmin")).status_code == 403
        assert (await admin.get(f"/api/v1/auth/organizations/{org_a}")).status_code == 200
        assert (await admin.get(f"/api/v1/auth/organizations/{org_b}")).status_code == 403
        assert (await other.get(f"/api/v1/auth/organizations/{org_a}")).status_code == 403
        assert (await other.get(f"/api/v1/auth/organizations/{org_b}")).status_code == 200
        assert (await owner.get(f"/api/v1/auth/organizations/{org_a}")).status_code == 403
        await check_login_redirects_by_current_grants(signing_key, owner_sub, admin_sub, other_sub, org_a)
        assert (await admin.put(member_a, headers=owner_origin, json={"role": "ADMIN", "status": "active"})).status_code == 403
        assert (await owner.put(member_a, headers=owner_origin, json={"role": "ADMIN", "status": "disabled"})).status_code == 204
        assert (await admin.get("/api/v1/auth/portals/admin")).status_code == 403
        assert (await admin.get(f"/api/v1/auth/organizations/{org_a}")).status_code == 403
        await login(admin, admin_oidc, admin_sub, "/admin", expected_destination="/client")
        assert (await owner.put(member_a, headers=owner_origin, json={"role": "CLIENT", "status": "disabled"})).status_code == 204
        with Session(database_admin) as db, db.begin():
            set_membership(db, org_b, admin_id, "ADMIN", "active")
            db.get(Organization, org_b).status = "disabled"
        await login(admin, admin_oidc, admin_sub, "/admin", expected_destination="/client")
        assert (await admin.get("/api/v1/auth/portals/admin")).status_code == 403
        assert (await admin.get("/api/v1/auth/navigation")).json() == {"home": "/client"}
        path = f"/api/v1/auth/accounts/{admin_id}/status"
        assert (await owner.patch(path, headers=owner_origin, json={"status": "disabled"})).status_code == 204
        assert (await admin.get("/api/v1/auth/me")).status_code == 401
        fields, _ = await begin(admin)
        assert (await callback(admin, admin_oidc, fields, admin_sub)).headers["location"] == "/login?error=google"
        assert (await owner.patch(f"/api/v1/auth/accounts/{owner_id}/status", headers=owner_origin,
                                  json={"status": "disabled"})).status_code == 403
        token = owner.cookies.get("pijar_session")
        with Session(database_admin) as db, db.begin():
            db.execute(update(WebSession).where(WebSession.token_digest == token_digest(token))
                       .values(created_at=now_utc() - timedelta(minutes=11)))
        assert (await owner.put(member_a, headers=owner_origin, json={"role": "ADMIN", "status": "active"})).status_code == 403
        with Session(database_admin) as db:
            events = set(db.scalars(select(AuditLog.action)).all())
            assert {"access.denied", "login.success", "login.failure", "role.assigned", "role.changed",
                    "membership.status_changed", "account.status_changed", "session.revoked"}.issubset(events)


async def test_rate_limit_and_database_constraints(database_admin, signing_key):
    async with auth_client(signing_key, rate=1) as (client, fixture):
        user = await login(client, fixture, f"persisted-{token_hex(5)}")
        second = await client.get("/api/v1/auth/google")
        assert second.status_code == 429 and second.headers["retry-after"] == "60"
        assert (await client.get("/api/v1/auth/me")).json()["id"] == user["id"]
    with Session(database_admin) as db:
        assert db.get(User, UUID(user["id"])).email == user["email"]
        with pytest.raises(IntegrityError):
            with db.begin_nested():
                db.add(User(email=user["email"], display_name="Synthetic duplicate"))
        with pytest.raises(IntegrityError):
            with db.begin_nested():
                db.add(OrganizationMember(org_id=uuid4(), user_id=UUID(user["id"]), role_code="CLIENT"))
    app_role = make_engine(DatabaseSettings())
    try:
        with app_role.connect() as connection:
            assert not connection.scalar(text("SELECT has_column_privilege(current_user, 'users', 'role_code', 'UPDATE')"))
            assert not connection.scalar(text("SELECT has_table_privilege(current_user, 'audit_logs', 'DELETE')"))
    finally:
        app_role.dispose()
