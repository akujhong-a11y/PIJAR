"""Mock Google HTTP only. PostgreSQL, private photo processing and MinIO are real."""

from contextlib import asynccontextmanager
from io import BytesIO
import os
from urllib.parse import parse_qs
from uuid import UUID, uuid4

from alembic import command
from cryptography.fernet import Fernet
import httpx
from PIL import Image
from pydantic import SecretStr
import pytest
from sqlalchemy import text

from app.main import create_app
from app.services.drive_google import DRIVE_SCOPE, FOLDER
from app.services.drive_jobs import run_drive_import
from integration.test_phase03 import anyio_backend, database, identities, migrate
from integration.test_phase04 import album_fixture, png

pytestmark = pytest.mark.skipif(
    os.environ.get("POSTGRES_HOST") != "postgres-auth-test", reason="Requires disposable PostgreSQL",
)
PREFIX = "/api/v1/drive"
KEY = "0-fixture-key"
REFRESH = "synthetic-refresh-marker"


class GoogleFixture:
    def __init__(self):
        self.content = {
            "one": png("orange"), "copy": png("orange"), "retry": png("blue"),
            "private": png("green"), "limited": png("yellow"), "revoked": png("white"),
        }
        self.failures = {"retry": 503, "limited": 429, "revoked": 403}
        self.media = []
        self.token_calls = []
        self.disconnected = False
        self.denied_refresh = False

    def item(self, identifier):
        if identifier == "folder":
            return {"id": identifier, "name": "Album fixture", "mimeType": FOLDER, "resourceKey": KEY}
        return {"id": identifier, "name": identifier + ".png", "mimeType": "image/png",
                "size": str(len(self.content[identifier])), "version": "1", "capabilities": {"canDownload": True}}

    def __call__(self, request):
        url = request.url
        if url.host == "oauth2.googleapis.com":
            fields = parse_qs(request.content.decode())
            if url.path == "/revoke":
                self.disconnected = fields["token"] == [REFRESH]
                return httpx.Response(200)
            grant = fields["grant_type"][0]
            self.token_calls.append(grant)
            if grant == "authorization_code":
                assert fields["code"] == ["synthetic-code"]
                assert fields["code_verifier"]
                assert fields["redirect_uri"][0].endswith("/api/drive/oauth/callback")
            elif self.denied_refresh:
                return httpx.Response(400, json={"error": "invalid_grant"})
            else:
                assert fields["refresh_token"] == [REFRESH]
            return httpx.Response(200, json={"access_token": "synthetic-access", "refresh_token": REFRESH,
                                            "expires_in": 3600, "scope": DRIVE_SCOPE})
        assert url.host == "www.googleapis.com" and request.method == "GET"
        if url.path.endswith("/files"):
            assert request.headers["X-Goog-Drive-Resource-Keys"] == "folder/" + KEY
            assert url.params["q"] == "'folder' in parents and trashed = false"
            if "pageToken" in url.params:
                assert url.params["pageToken"] == "synthetic-next"
                return httpx.Response(200, json={"files": [self.item("retry"), self.item("limited"), self.item("revoked")]})
            return httpx.Response(200, json={"nextPageToken": "synthetic-next", "files": [
                self.item("one"), self.item("copy"), {"id": "unsupported", "name": "Ignore.pdf", "mimeType": "application/pdf"},
            ]})
        identifier = url.path.rsplit("/", 1)[-1]
        if identifier == "private" and request.headers.get("Authorization") != "Bearer synthetic-access":
            return httpx.Response(404)
        if "alt" not in url.params:
            return httpx.Response(200, json=self.item(identifier))
        self.media.append(identifier)
        if identifier in self.failures:
            status = self.failures.pop(identifier)
            return httpx.Response(status, headers={"Retry-After": "5"} if status == 429 else {})
        return httpx.Response(200, content=self.content[identifier])


@asynccontextmanager
async def mocked(settings, fixture):
    config = settings.model_copy(update={
        "google_drive_client_id": "fixture-drive-client",
        "google_drive_client_secret": SecretStr("fixture-drive-secret"),
        "google_drive_encryption_key": SecretStr(Fernet.generate_key().decode()),
        "google_drive_api_key": SecretStr("fixture-public-key"),
        "google_drive_picker_api_key": "fixture-browser-key", "google_drive_project_number": "123456",
    })
    app = create_app(config, drive_transport=httpx.MockTransport(fixture))
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=config.web_base_url) as api:
            yield api, app.state


async def connect(api, endpoint, admin, outsider):
    result = await api.post(endpoint + "/connect", headers=admin)
    assert result.status_code == 200
    query = parse_qs(httpx.URL(result.json()["url"]).query.decode())
    assert query["scope"] == [DRIVE_SCOPE] and query["code_challenge_method"] == ["S256"]
    params = {"state": query["state"][0], "code": "synthetic-code"}
    callback = f"{PREFIX}/oauth/callback"
    assert (await api.get(callback, params=params, headers=outsider)).headers["location"].endswith("drive=restart")
    result = await api.get(callback, params=params, headers=admin)
    assert result.status_code == 303 and result.headers["location"].endswith("drive=connected")
    assert (await api.get(callback, params=params, headers=admin)).headers["location"].endswith("drive=restart")


async def start(api, endpoint, admin, body, *, names=None):
    result = await api.post(endpoint + "/preview", headers=admin, json=body)
    assert result.status_code == 201
    selection = result.json()
    route = f"{PREFIX}/imports/{selection['id']}"
    items = [file["id"] for file in selection["items"] if names is None or file["name"] in names]
    payload = {"items": items, "attest": True}
    return selection, route, payload


def drain(state, count=1):
    for _ in range(count):
        run_drive_import(state.engine, state.storage, state.drive)


def test_drive_migration_reverse_preserves_authorized_catalog(database):
    _, owner, config = database
    migrate(config, "0005_indexing_infrastructure", command.downgrade)
    try:
        with owner.connect() as db:
            assert db.scalar(text("SELECT to_regclass('drive_imports') IS NULL"))
            assert db.scalar(text("SELECT to_regclass('photos') IS NOT NULL"))
            assert db.scalar(text("SELECT to_regclass('face_embeddings') IS NOT NULL"))
    finally:
        migrate(config, "head")
    with owner.connect() as db:
        assert db.scalar(text("SELECT to_regclass('drive_import_items') IS NOT NULL"))


@pytest.mark.anyio
async def test_public_folder_selection_duplicates_retry_limits_and_storage(database, identities):
    settings, owner, _ = database
    fixture = GoogleFixture()
    async with mocked(settings, fixture) as (api, state):
        users, event_id, _, album = await album_fixture(api, settings, identities)
        admin = users["admin_a"]
        endpoint = f"{PREFIX}/albums/{album}"
        encryption_key = state.settings.google_drive_encryption_key
        state.settings.google_drive_encryption_key = SecretStr("")
        status = await api.get(endpoint + "/connection", headers=admin)
        assert status.json() == {
            "public_enabled": False, "oauth_enabled": False,
            "picker_enabled": False, "connected": False,
        }
        state.settings.google_drive_encryption_key = encryption_key
        body = {"mode": "public", "url": f"https://drive.google.com/drive/folders/folder?resourcekey={KEY}"}
        assert (await api.post(endpoint + "/preview", headers={"Origin": settings.web_base_url}, json=body)).status_code == 401
        assert (await api.post(endpoint + "/preview", headers=users["admin_b"], json=body)).status_code == 404
        assert (await api.post(endpoint + "/preview", headers=admin | {"Origin": "https://other.test"}, json=body)).status_code == 403
        selection, route, payload = await start(api, endpoint, admin, body, names={"one.png", "copy.png", "retry.png", "limited.png"})
        assert len(selection["items"]) == 5 and selection["skipped"] == 1 and not selection["truncated"]
        accepted = await api.post(route, json=payload, headers=admin)
        assert accepted.status_code == 202
        assert (await api.post(route, json=payload, headers=admin)).json() == accepted.json()
        assert (await api.post(route, json={**payload, "items": payload["items"][:1]}, headers=admin)).status_code == 409
        assert (await api.get(route, headers=users["admin_b"])).status_code == 404
        drain(state, 4)
        status = (await api.get(route, headers=admin)).json()
        codes = {item["name"]: item["error_code"] for item in status["items"]}
        assert codes["limited.png"] == "drive_rate_limit" and codes["retry.png"] == "drive_unavailable"
        with owner.begin() as db:
            db.execute(text("UPDATE drive_import_items SET retry_at=now() WHERE import_id=:id AND retry_at IS NOT NULL"),
                       {"id": UUID(selection["id"])})
        drain(state)
        partial = (await api.get(route, headers=admin)).json()
        assert partial["batch"]["status"] == "partial" and partial["can_retry"]
        assert (await api.post(route + "/retry", headers=users["admin_b"])).status_code == 404
        assert (await api.post(route + "/retry", headers=admin)).status_code == 202
        drain(state, 2)
        final = (await api.get(route, headers=admin)).json()
        assert (final["batch"]["status"], final["batch"]["ready"], final["batch"]["duplicates"]) == ("succeeded", 3, 1)
        assert "revoked" not in fixture.media
        assert {item["status"] for item in final["items"]} == {"ready", "duplicate"}
        history = await api.get(endpoint + "/imports", headers=admin)
        assert history.json()["items"][0]["id"] == selection["id"]
        media = await api.get(f"/api/v1/albums/{album}/photos?scope=managed", headers=admin)
        assert len(media.json()["items"]) == 3
        for photo in media.json()["items"]:
            assert not photo["participant_visible"]
            result = await api.get(f"/api/v1/photos/{photo['id']}/thumbnail?scope=managed", headers=admin)
            assert result.status_code == 200 and result.headers["content-type"] == "image/jpeg"
        with owner.connect() as db:
            args = {"event": UUID(event_id)}
            assert db.scalar(text("SELECT count(*) FROM photos WHERE event_id=:event AND status='ready'"), args) == 3
            assert db.scalar(text("SELECT count(*) FROM indexing_jobs WHERE event_id=:event"), args) == 0


@pytest.mark.anyio
async def test_oauth_picker_expiry_disconnect_and_revoked_source(database, identities):
    settings, owner, _ = database
    fixture = GoogleFixture()
    async with mocked(settings, fixture) as (api, state):
        users, _, _, album = await album_fixture(api, settings, identities)
        endpoint = f"{PREFIX}/albums/{album}"
        admin = users["admin_a"]
        await connect(api, endpoint, admin, users["admin_b"])
        with owner.connect() as db:
            assert all(REFRESH not in entry for entry in db.scalars(text("SELECT refresh_ciphertext FROM drive_grants")))
        assert (await api.post(endpoint + "/picker", headers=admin)).json()["access_token"] == "synthetic-access"
        body = {"mode": "authorized", "files": [{"id": "private"}]}
        _, route, payload = await start(api, endpoint, admin, body)
        assert (await api.post(route, headers=admin, json=payload)).status_code == 202
        drain(state)
        assert (await api.get(route, headers=admin)).json()["batch"]["ready"] == 1
        assert fixture.token_calls.count("refresh_token") >= 3
        _, pending, payload = await start(api, endpoint, admin, body)
        assert (await api.post(pending, headers=admin, json=payload)).status_code == 202
        fixture.denied_refresh = True
        drain(state)
        failed = (await api.get(pending, headers=admin)).json()
        assert failed["items"][0]["error_code"] == "drive_reconnect"
        assert fixture.media == ["private"]
        fixture.denied_refresh = False
        public = {"mode": "public", "url": "https://drive.google.com/file/d/revoked/view"}
        _, denied, payload = await start(api, endpoint, admin, public)
        assert (await api.post(denied, headers=admin, json=payload)).status_code == 202
        drain(state)
        assert (await api.get(denied, headers=admin)).json()["items"][0]["error_code"] == "drive_source_denied"
        _, waiting, payload = await start(api, endpoint, admin, body)
        assert (await api.post(waiting, headers=admin, json=payload)).status_code == 202
        assert (await api.delete(endpoint + "/connection", headers=admin)).json() == {"provider_revoked": True}
        drain(state)
        assert (await api.get(waiting, headers=admin)).json()["items"][0]["error_code"] == "drive_reconnect"
        assert fixture.disconnected and fixture.media.count("private") == 1


@pytest.mark.anyio
async def test_draft_thumbnails_recheck_access_and_do_not_import(database, identities):
    settings, owner, _ = database
    fixture = GoogleFixture()
    with Image.new("RGB", (1200, 800), "green") as source, BytesIO() as saved:
        source.save(saved, format="PNG")
        fixture.content["private"] = saved.getvalue()
    fixture.content["one"] = b"not actually an image"

    async with mocked(settings, fixture) as (api, state):
        users, event_id, _, album = await album_fixture(api, settings, identities)
        admin = users["admin_a"]
        endpoint = f"{PREFIX}/albums/{album}"
        await connect(api, endpoint, admin, users["admin_b"])
        body = {"mode": "authorized", "files": [{"id": "private"}]}
        private, draft, payload = await start(api, endpoint, admin, body)
        item = private["items"][0]["id"]
        route = f"{draft}/items/{item}/thumbnail"
        assert (await api.get(route)).status_code == 401
        for user in ("client", "admin_b", "owner"):
            assert (await api.get(route, headers=users[user])).status_code == 404
        assert (await api.get(f"{draft}/items/{uuid4()}/thumbnail", headers=admin)).status_code == 404
        assert fixture.media == []
        assert "synthetic-access" not in str(private) and "source_id" not in private["items"][0]

        image = await api.get(route, headers=admin)
        assert image.status_code == 200 and image.headers["Content-Type"] == "image/jpeg"
        assert image.headers["Cache-Control"] == "no-store"
        assert image.headers["Cross-Origin-Resource-Policy"] == "same-origin"
        assert image.headers["X-Content-Type-Options"] == "nosniff"
        with Image.open(BytesIO(image.content)) as decoded:
            assert decoded.format == "JPEG" and decoded.size == (640, 427)
        with owner.connect() as db:
            assert db.scalar(text("SELECT count(*) FROM photos WHERE event_id=:event"), {"event": UUID(event_id)}) == 0

        public = {"mode": "public", "url": "https://drive.google.com/file/d/one/view"}
        _, invalid, invalid_payload = await start(api, endpoint, admin, public)
        broken = await api.get(f"{invalid}/items/{invalid_payload['items'][0]}/thumbnail", headers=admin)
        assert broken.status_code == 415
        selection, pending, valid_payload = await start(
            api, endpoint, admin, public | {"url": "https://drive.google.com/file/d/copy/view"},
        )
        public_route = f"{pending}/items/{valid_payload['items'][0]}/thumbnail"
        assert (await api.get(public_route, headers=admin)).status_code == 200
        with owner.begin() as db:
            db.execute(text("UPDATE drive_imports SET expires_at=now() WHERE id=:id"), {"id": UUID(selection["id"])})
        assert (await api.get(public_route, headers=admin)).status_code == 404
        assert (await api.post(draft, json=payload, headers=admin)).status_code == 202
        assert (await api.get(route, headers=admin)).status_code == 404
        drain(state)
        assert (await api.get(draft, headers=admin)).json()["batch"]["status"] == "succeeded"

        _, revoked, revoked_payload = await start(api, endpoint, admin, body)
        assert (await api.delete(endpoint + "/connection", headers=admin)).status_code == 200
        expired = await api.get(f"{revoked}/items/{revoked_payload['items'][0]}/thumbnail", headers=admin)
        assert expired.status_code == 401 and expired.json()["error"]["code"] == "drive_reconnect"


@pytest.mark.anyio
async def test_worker_rechecks_tenant_and_rejects_forged_media(database, identities):
    settings, owner, _ = database
    fixture = GoogleFixture()
    fixture.content["one"] = b"not a png despite the Google fixture MIME"
    async with mocked(settings, fixture) as (api, state):
        users, event_id, _, album = await album_fixture(api, settings, identities)
        admin = users["admin_a"]
        endpoint = f"{PREFIX}/albums/{album}"
        body = {"mode": "public", "url": "https://drive.google.com/file/d/one/view"}
        _, route, payload = await start(api, endpoint, admin, body)
        assert (await api.post(route, headers=admin, json=payload)).status_code == 202
        drain(state)
        assert (await api.get(route, headers=admin)).json()["items"][0]["error_code"] == "invalid_image"
        assert fixture.media == ["one"]
        _, route, payload = await start(api, endpoint, admin, body)
        assert (await api.post(route, headers=admin, json=payload)).status_code == 202
        (_, _), _, actor = identities
        with owner.begin() as db:
            db.execute(text("UPDATE organization_members SET status='disabled' WHERE user_id=:actor"), {"actor": actor})
        drain(state)
        assert fixture.media == ["one"]
        assert (await api.get(route, headers=admin)).status_code == 404
        with owner.connect() as db:
            params = {"event": UUID(event_id), "import": UUID(route.rsplit("/", 1)[-1])}
            assert db.scalar(text("SELECT count(*) FROM photos WHERE event_id=:event"), params) == 0
            assert db.scalar(text("SELECT error_code FROM drive_import_items WHERE import_id=:import"), params) == "drive_destination_denied"
