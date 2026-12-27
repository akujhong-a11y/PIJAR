"""Exercise the private photo pipeline using only synthetic content and disposable PostgreSQL."""

from io import BytesIO
import os
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZipFile

from alembic import command
from alembic.script import ScriptDirectory
from botocore.exceptions import ClientError
from PIL import Image
import pytest
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.database import make_engine
from app.models.photos import ObjectCleanup, Photo
from app.services.photo_jobs import run_ingestion
from app.services.storage import ObjectStorage, make_s3_client
from integration.test_phase03 import anyio_backend, database, event, headers, identities, migrate, runtime

pytestmark = pytest.mark.skipif(
    os.environ.get("POSTGRES_HOST") != "postgres-auth-test", reason="Requires the disposable auth database",
)
PREFIX = "/api/v1"


def png(color):
    output = BytesIO()
    with Image.new("RGB", (48, 32), color) as image:
        image.save(output, format="PNG")
    return output.getvalue()


def zipped(items):
    output = BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for filename, content in items:
            archive.writestr(filename, content)
    return output.getvalue()


def drain(settings, *iterations):
    engine = make_engine(settings)
    storage = ObjectStorage(settings)
    try:
        for _ in iterations or (None,):
            run_ingestion(engine, storage)
    finally:
        storage.close()
        engine.dispose()


async def album_fixture(api, settings, identities):
    (org_a, org_b), tokens, _ = identities
    access = {name: headers(settings, token) for name, token in tokens.items()}
    first = await event(api, access["admin_a"], org_a, "photo-event")
    second = await event(api, access["admin_b"], org_b, "outside-photo-event")
    response = await api.post(f"{PREFIX}/events/{first}/albums", json={"title": "Synthetic album"},
                              headers=access["admin_a"])
    assert response.status_code == 201
    album = response.json()["id"]
    return access, first, second, album


async def submit(api, album, access, files, *, source="images", visible=False, key=None):
    return await api.post(
        f"{PREFIX}/albums/{album}/uploads/{source}",
        headers={**access, "Idempotency-Key": str(key or uuid4())},
        files=[("files", item) for item in files],
        data={"attest": "true", "participant_visible": str(visible).lower()},
    )


async def read_batch(api, access, batch_id):
    response = await api.get(f"{PREFIX}/uploads/{batch_id}", headers=access)
    assert response.status_code == 200
    return response.json()


def test_additive_migration_and_reverse_preserve_catalog(database):
    _, engine, config = database
    migrate(config, "0003_event_and_album", command.downgrade)
    try:
        with engine.connect() as db:
            assert db.scalar(text("SELECT to_regclass('photos') IS NULL"))
            assert db.scalar(text("SELECT to_regclass('events') IS NOT NULL"))
            assert db.scalar(text("SELECT to_regclass('organization_members') IS NOT NULL"))
    finally:
        migrate(config, "head")
    with engine.connect() as db:
        assert db.scalar(text("SELECT version_num FROM alembic_version")) == ScriptDirectory.from_config(config).get_current_head()
        assert db.scalar(text("SELECT to_regclass('photo_object_cleanup') IS NOT NULL"))


@pytest.mark.anyio
async def test_photo_storage_dedupe_and_independent_access(database, identities):
    settings, engine, _ = database
    async with runtime(settings) as api:
        users, identifier, other_event, album = await album_fixture(api, settings, identities)
        organizer = users["admin_a"]
        photo = ("synthetic.png", png("orange"), "image/png")
        for outside in ("admin_b", "client", "owner"):
            assert (await submit(api, album, users[outside], [photo])).status_code == 404
        assert (await submit(api, album, headers(settings), [photo])).status_code == 401
        assert (await submit(api, album, organizer | {"Origin": "http://elsewhere.test"}, [photo])).status_code == 403

        key = uuid4()
        accepted = await submit(api, album, organizer, [photo, photo], key=key)
        assert accepted.status_code == 202, accepted.text
        batch = accepted.json()["id"]
        same = await submit(api, album, organizer, [photo, photo], key=key)
        assert same.json()["id"] == batch
        changed = await submit(api, album, organizer, [photo], key=key)
        assert changed.status_code == 409
        assert (await api.delete(f"{PREFIX}/events/{identifier}", headers=organizer)).status_code == 409
        drain(settings)
        result = await read_batch(api, organizer, batch)
        assert (result["status"], result["ready"], result["duplicates"]) == ("succeeded", 1, 1)

        invite = await api.post(f"{PREFIX}/events/{identifier}/invitations", headers=organizer, json={})
        token = invite.json()["token"]
        joined = await api.post(f"{PREFIX}/invitations/redeem", headers=users["client"], json={"token": token})
        assert joined.status_code == 200
        route = f"{PREFIX}/albums/{album}/photos"
        assert (await api.get(route, headers=users["client"])).json()["items"] == []
        managed = (await api.get(route, params={"scope": "managed"}, headers=organizer)).json()["items"]
        assert len(managed) == 1 and managed[0]["participant_visible"] is False
        resource = f"{PREFIX}/photos/{managed[0]['id']}"
        with Session(engine) as db:
            row = db.scalar(select(Photo).where(Photo.batch_id == batch))
            prefix = row.object_prefix
        storage = ObjectStorage(settings)
        anonymous = make_s3_client(settings, signed=False)
        try:
            assert storage.read(prefix + "original") == photo[1]
            with pytest.raises(ClientError):
                anonymous.get_object(Bucket=settings.s3_bucket, Key=prefix + "thumbnail")
        finally:
            anonymous.close()
            storage.close()
        for outside in ("admin_b", "client", "owner"):
            assert (await api.get(resource + "/thumbnail", headers=users[outside])).status_code == 404
            assert (await api.patch(resource, headers=users[outside], json={"participant_visible": True})).status_code == 404
        assert (await api.patch(resource, headers=organizer, json={"participant_visible": True})).status_code == 200
        preview = await api.get(resource + "/thumbnail", headers=users["client"])
        assert preview.status_code == 200 and preview.headers["content-type"] == "image/jpeg"
        assert preview.headers["cache-control"] == "no-store"
        with Image.open(BytesIO(preview.content)) as image:
            assert image.size == (48, 32) and not image.getexif()
        assert (await api.get(resource + "/thumbnail")).status_code == 401
        assert (await api.get(resource + "/thumbnail", headers=users["other"])).status_code == 404
        assert (await api.delete(f"{PREFIX}/events/{identifier}/invitations/{invite.json()['id']}", headers=organizer)).status_code == 204
        assert (await api.get(resource + "/thumbnail", headers=users["client"])).status_code == 404

        other_album = (await api.post(f"{PREFIX}/events/{other_event}/albums", headers=users["admin_b"],
                                     json={"title": "Other tenant fixture"})).json()["id"]
        outside_upload = await submit(api, other_album, users["admin_b"], [photo])
        assert outside_upload.status_code == 202
        drain(settings)
        assert (await read_batch(api, users["admin_b"], outside_upload.json()["id"]))["ready"] == 1
        assert (await api.get(f"{PREFIX}/uploads/{batch}", headers=users["admin_b"])).status_code == 404

        for name, event_id in (("admin_a", identifier), ("admin_b", other_event)):
            assert (await api.delete(f"{PREFIX}/events/{event_id}", headers=users[name])).status_code == 204
        drain(settings, 1, 2)
        with Session(engine) as db:
            assert db.get(ObjectCleanup, prefix) is None
        storage = ObjectStorage(settings)
        try:
            with pytest.raises(ClientError):
                storage.read(prefix + "thumbnail")
        finally:
            storage.close()


@pytest.mark.anyio
async def test_validation_zip_and_retry(database, identities, monkeypatch):
    settings, _, _ = database
    async with runtime(settings) as api:
        users, identifier, _, album = await album_fixture(api, settings, identities)
        organizer = users["admin_a"]
        foto = png("navy")
        wrong = await submit(api, album, organizer, [("check.png", foto, "image/jpeg")])
        assert wrong.status_code == 415
        with monkeypatch.context() as patch:
            patch.setattr("app.api.photos.MAX_REQUEST_BYTES", 200)
            limited = await submit(api, album, organizer, [("check.png", foto, "image/png")])
            assert limited.status_code == 413

        for items in (
            [("folder/../synthetic.png", foto)],
            [("fixture.png", b"A" * 80_000)],
            [("fixture.txt", b"synthetic")],
            [(f"entry-{i}.png", foto) for i in range(51)],
        ):
            rejected = await submit(api, album, organizer, [("fixture.zip", zipped(items), "application/zip")], source="zip")
            assert rejected.status_code == 202
            drain(settings)
            status = await read_batch(api, organizer, rejected.json()["id"])
            assert status["status"] == "failed" and status["error_code"] == "unsafe_archive"
            assert status["ready"] == 0 and not status["can_retry"]

        archive = zipped([("folder/good.png", foto), ("corrupt.png", foto[:12])])
        accepted = await submit(api, album, organizer, [("fixture.zip", archive, "application/zip")], source="zip")
        batch_id = accepted.json()["id"]
        put = ObjectStorage.put
        with monkeypatch.context() as patch:
            def unavailable(self, key, data, mime):
                if key.endswith("/thumbnail"):
                    raise OSError("synthetic storage interruption")
                put(self, key, data, mime)
            patch.setattr(ObjectStorage, "put", unavailable)
            drain(settings)
        failure = await read_batch(api, organizer, batch_id)
        assert failure["status"] == "failed" and failure["can_retry"]
        retry = f"{PREFIX}/uploads/{batch_id}/retry"
        assert (await api.post(retry, headers=users["admin_b"])).status_code == 404
        assert (await api.post(retry, headers=organizer)).status_code == 202
        assert (await api.post(retry, headers=organizer)).status_code == 202
        drain(settings)
        result = await read_batch(api, organizer, batch_id)
        assert (result["status"], result["attempts"], result["ready"], result["rejected"]) == ("partial", 2, 1, 1)
        assert not result["can_retry"]
        assert (await api.post(retry, headers=organizer)).status_code == 409
        assert (await api.delete(f"{PREFIX}/events/{identifier}", headers=organizer)).status_code == 204
        drain(settings, 1, 2)
