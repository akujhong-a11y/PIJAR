"""Read-only Google Drive requests and the isolated OAuth grant."""

from collections import deque
from dataclasses import dataclass
from hashlib import sha256
from base64 import urlsafe_b64encode
import json
import logging
import re
from time import monotonic
from urllib.parse import parse_qs, urlencode, urlsplit

from cryptography.fernet import Fernet, InvalidToken
import httpx

from app.services.image_input import IMAGE_TYPES, MAX_IMAGE_BYTES, extension, image_type

DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
FILES_URL = "https://www.googleapis.com/drive/v3/files"
FOLDER = "application/vnd.google-apps.folder"
RESOURCE_PATTERN = r"[A-Za-z0-9_-]{1,128}"
FIELDS = "id,name,mimeType,size,resourceKey,capabilities(canDownload),trashed,version"
MAX_ITEMS = 100
MAX_FOLDERS = 12
MAX_DEPTH = 3
MAX_LIST_CALLS = 24
MAX_JSON = 512 * 1024

logging.getLogger("httpx").setLevel(logging.WARNING)


class DriveFault(Exception):
    def __init__(self, code: str, status: int, *, retryable=False, delay=0):
        super().__init__(code)
        self.code, self.status, self.retryable, self.delay = code, status, retryable, delay


@dataclass(frozen=True)
class Reference:
    id: str
    key: str | None = None


def valid_resource(value):
    return isinstance(value, str) and re.fullmatch(RESOURCE_PATTERN, value) is not None


def parse_link(link: str) -> Reference:
    invalid = DriveFault("drive_invalid_link", 422)
    if len(link) > 1000 or any(char.isspace() or ord(char) < 32 for char in link):
        raise invalid
    try:
        url = urlsplit(link)
        fields = parse_qs(url.query, max_num_fields=12)
    except ValueError:
        raise invalid from None
    if url.scheme != "https" or url.netloc != "drive.google.com" or url.fragment:
        raise invalid
    path = re.fullmatch(rf"/(?:file/d/({RESOURCE_PATTERN})(?:/(?:view|edit|preview))?|(?:drive/(?:u/[0-9]+/)?)?folders/({RESOURCE_PATTERN}))/?", url.path)
    raw_ids = fields.get("id", [])
    identifier = (path.group(1) or path.group(2)) if path else (
        raw_ids[0] if url.path in {"/open", "/uc"} and len(raw_ids) == 1 else None
    )
    keys = fields.get("resourcekey", []) + fields.get("resourceKey", [])
    if not valid_resource(identifier) or len(keys) > 1 or (keys and not valid_resource(keys[0])):
        raise invalid
    return Reference(identifier, keys[0] if keys else None)


@dataclass(frozen=True)
class RemoteFile:
    reference: Reference
    name: str
    mime: str
    size: int
    version: str | None
    downloadable: bool

    @property
    def photo(self) -> bool:
        return 0 < self.size <= MAX_IMAGE_BYTES and self.downloadable and IMAGE_TYPES.get(extension(self.name)) == self.mime


def remote_file(data: dict) -> RemoteFile:
    identifier = data.get("id")
    if not valid_resource(identifier) or data.get("trashed") is True:
        raise DriveFault("drive_source_denied", 403)
    key = data.get("resourceKey")
    name = re.sub(r"[\x00-\x1f\x7f]", " ", str(data.get("name") or "Foto"))
    if len(name) > 180:
        suffix = extension(name)
        name = name[:172] + (suffix if len(suffix) <= 8 else "")
    raw_size = str(data.get("size", ""))
    version = str(data.get("version", ""))
    capabilities = data.get("capabilities")
    return RemoteFile(Reference(identifier, key if valid_resource(key) else None),
                      name, str(data.get("mimeType") or ""),
                      int(raw_size) if re.fullmatch(r"[0-9]{1,19}", raw_size) else 0,
                      version if re.fullmatch(r"[0-9]{1,40}", version) else None,
                      isinstance(capabilities, dict) and capabilities.get("canDownload") is True)


@dataclass(frozen=True)
class Token:
    access: str
    refresh: str | None
    expires_in: int


def bounded(response, limit, deadline):
    result = bytearray()
    for chunk in response.iter_bytes():
        if monotonic() > deadline:
            raise DriveFault("drive_unavailable", 503, retryable=True)
        if len(result) + len(chunk) > limit:
            raise DriveFault("drive_file_size", 413)
        result.extend(chunk)
    return bytes(result)


def json_object(raw):
    try:
        payload = json.loads(raw)
    except (ValueError, UnicodeError):
        raise DriveFault("drive_unavailable", 503, retryable=True) from None
    if not isinstance(payload, dict):
        raise DriveFault("drive_unavailable", 503, retryable=True)
    return payload


class GoogleDrive:
    def __init__(self, settings, transport=None):
        self.settings = settings
        self.client = httpx.Client(transport=transport, trust_env=False, follow_redirects=False,
                                   headers={"Accept-Encoding": "identity"}, timeout=httpx.Timeout(6.0, connect=3.0))

    def close(self) -> None:
        self.client.close()

    def authorization_url(self, state: str, verifier: str) -> str:
        challenge = urlsafe_b64encode(sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        return AUTH_URL + "?" + urlencode({
            "client_id": self.settings.google_drive_client_id,
            "redirect_uri": self.settings.drive_callback_uri, "scope": DRIVE_SCOPE,
            "response_type": "code", "state": state, "code_challenge": challenge,
            "code_challenge_method": "S256", "access_type": "offline", "prompt": "consent select_account",
        })

    def encrypt(self, refresh: str) -> str:
        return Fernet(self.settings.google_drive_encryption_key.get_secret_value()).encrypt(refresh.encode()).decode()

    def decrypt(self, ciphertext: str) -> str:
        try:
            return Fernet(self.settings.google_drive_encryption_key.get_secret_value()).decrypt(ciphertext).decode()
        except (InvalidToken, ValueError, UnicodeError):
            raise DriveFault("drive_reconnect", 401) from None

    @staticmethod
    def response_error(response):
        status = response.status_code
        if status == 401:
            return DriveFault("drive_reconnect", 401)
        reason = next(response.iter_bytes(chunk_size=4096), b"").lower() if status == 403 else b""
        if status == 429 or any(marker in reason for marker in (b"ratelimitexceeded", b"quotaexceeded", b"dailylimitexceeded")):
            raw = response.headers.get("Retry-After", "")[:8]
            return DriveFault("drive_rate_limit", 429, retryable=True,
                              delay=min(900, int(raw)) if raw.isdecimal() else 0)
        if status >= 500:
            return DriveFault("drive_unavailable", 503, retryable=True)
        return DriveFault("drive_source_denied", 403)

    def token(self, **form) -> Token:
        if not self.settings.drive_oauth_enabled:
            raise DriveFault("drive_unconfigured", 503)
        try:
            with self.client.stream("POST", TOKEN_URL, data={
                **form, "client_id": self.settings.google_drive_client_id,
                "client_secret": self.settings.google_drive_client_secret.get_secret_value(),
            }) as response:
                if response.status_code == 400:
                    raise DriveFault("drive_reconnect", 401)
                if response.status_code != 200:
                    raise self.response_error(response)
                data = json_object(bounded(response, 32 * 1024, monotonic() + 12))
            token = data["access_token"]
            refresh = data.get("refresh_token")
            scope = data.get("scope")
            expiry = int(data.get("expires_in", 3600))
            if (not isinstance(token, str) or not 0 < len(token) <= 4096
                or refresh is not None and (not isinstance(refresh, str) or not 0 < len(refresh) <= 4096)
                or scope is not None and set(scope.split()) != {DRIVE_SCOPE}):
                raise DriveFault("drive_reconnect", 401)
            return Token(token, refresh, max(0, min(expiry, 3600)))
        except (httpx.HTTPError, TypeError, KeyError, ValueError, AttributeError):
            raise DriveFault("drive_unavailable", 503, retryable=True) from None

    def exchange(self, code, verifier):
        return self.token(grant_type="authorization_code", code=code, code_verifier=verifier,
                          redirect_uri=self.settings.drive_callback_uri)

    def access(self, ciphertext):
        return self.token(grant_type="refresh_token", refresh_token=self.decrypt(ciphertext))

    def revoke(self, ciphertext):
        try:
            with self.client.stream("POST", REVOKE_URL, data={"token": self.decrypt(ciphertext)}) as response:
                return response.status_code == 200
        except (DriveFault, httpx.HTTPError):
            return False

    def get(self, endpoint, reference, access, query, limit, deadline):
        if monotonic() > deadline:
            raise DriveFault("drive_unavailable", 503, retryable=True)
        headers = {}
        if access:
            headers["Authorization"] = f"Bearer {access}"
        else:
            key = self.settings.google_drive_api_key.get_secret_value()
            if not key:
                raise DriveFault("drive_public_unconfigured", 503)
            headers["X-Goog-Api-Key"] = key
        if reference.key:
            headers["X-Goog-Drive-Resource-Keys"] = f"{reference.id}/{reference.key}"
        try:
            with self.client.stream("GET", FILES_URL + endpoint, params=query, headers=headers) as response:
                if response.status_code != 200:
                    raise self.response_error(response)
                return bounded(response, limit, deadline)
        except httpx.HTTPError:
            raise DriveFault("drive_unavailable", 503, retryable=True) from None

    def metadata(self, ref, access, deadline):
        raw = self.get("/" + ref.id, ref, access, {"fields": FIELDS, "supportsAllDrives": "true"}, MAX_JSON, deadline)
        data = remote_file(json_object(raw))
        if data.reference.id != ref.id:
            raise DriveFault("drive_source_denied", 403)
        return data

    def download(self, ref, access, *, mime, size, version):
        deadline = monotonic() + 20
        current = self.metadata(ref, access, deadline)
        if not current.photo:
            raise DriveFault("drive_source_denied", 403)
        if current.mime != mime or current.size != size or (version is not None and current.version != version):
            raise DriveFault("drive_source_changed", 409)
        data = self.get("/" + ref.id, ref, access, {"alt": "media", "supportsAllDrives": "true"}, size, deadline)
        if len(data) != size or image_type(data[:8]) != mime:
            raise DriveFault("invalid_image", 415)
        return data

    def preview(self, roots, access):
        deadline = monotonic() + 14
        queue, seen, items = deque(), set(), {}
        skipped, calls, truncated = 0, 0, False
        for ref in roots:
            try:
                entry = self.metadata(ref, access, deadline)
            except DriveFault as error:
                if len(roots) == 1 or error.code != "drive_source_denied":
                    raise
                skipped += 1
                continue
            if entry.mime == FOLDER:
                queue.append((Reference(ref.id, entry.reference.key or ref.key), 0))
            elif entry.photo:
                items[ref.id] = (entry, entry.reference.key or ref.key)
            else:
                skipped += 1
        while queue and len(items) < MAX_ITEMS and calls < MAX_LIST_CALLS and len(seen) < MAX_FOLDERS:
            folder, depth = queue.popleft()
            if folder.id in seen:
                continue
            seen.add(folder.id)
            params = {"q": f"'{folder.id}' in parents and trashed = false", "pageSize": 50,
                      "fields": f"nextPageToken,incompleteSearch,files({FIELDS})",
                      "supportsAllDrives": "true", "includeItemsFromAllDrives": "true"}
            while calls < MAX_LIST_CALLS and len(items) < MAX_ITEMS:
                calls += 1
                try:
                    page = json_object(self.get("", folder, access, params, MAX_JSON, deadline))
                except DriveFault as error:
                    if depth == 0 or error.code != "drive_source_denied":
                        raise
                    skipped += 1
                    break
                truncated |= page.get("incompleteSearch") is True
                raw_files = page.get("files", [])
                if not isinstance(raw_files, list) or len(raw_files) > 50:
                    raise DriveFault("drive_unavailable", 503, retryable=True)
                for raw in raw_files:
                    if not isinstance(raw, dict) or raw.get("trashed") is True:
                        skipped += 1
                        continue
                    entry = remote_file(raw)
                    if entry.mime == FOLDER:
                        if depth < MAX_DEPTH:
                            queue.append((entry.reference, depth + 1))
                        else:
                            truncated = True
                    elif entry.photo and len(items) < MAX_ITEMS:
                        items[entry.reference.id] = (entry, entry.reference.key)
                    elif not entry.photo:
                        skipped += 1
                    else:
                        truncated = True
                token = page.get("nextPageToken")
                if not isinstance(token, str) or not 0 < len(token) <= 2048:
                    break
                params["pageToken"] = token
                if calls >= MAX_LIST_CALLS or len(items) >= MAX_ITEMS:
                    truncated = True
        return list(items.values()), skipped, bool(queue) or truncated
