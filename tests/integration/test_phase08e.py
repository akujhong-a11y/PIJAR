"""Download acceptance with two independent participant grants and private fixture originals."""

import asyncio
import os
from datetime import timedelta
from hashlib import sha256
from io import BytesIO
from secrets import token_urlsafe
from threading import Event
from uuid import UUID, uuid4
from zipfile import ZipFile

import pytest
from alembic import command
from botocore.exceptions import ClientError
from PIL import Image
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.database import make_engine
from app.models.identity import AuditLog, WebSession
from app.models.photos import Photo, PhotoDownload
from app.security.web_session import now_utc, token_digest
from app.services.photo_downloads import CANCELLED, archive_key, clean_expired, run_downloads
from app.services.storage import ObjectStorage, make_s3_client
from integration.test_phase03 import anyio_backend, database, headers, identities, migrate, runtime
from integration.test_phase04 import album_fixture, drain, png, submit

pytestmark = pytest.mark.skipif(
    os.environ.get("POSTGRES_HOST") != "postgres-auth-test", reason="Use the disposable auth test database",
)
BASE = "/api/v1"


async def redeem(api, event_id, admin, client):
    invite = await api.post(f"{BASE}/events/{event_id}/invitations", headers=admin, json={})
    assert invite.status_code == 201
    invitation = invite.json()
    response = await api.post(f"{BASE}/invitations/redeem", headers=client, json={"token": invitation["token"]})
    assert response.status_code == 200
    return invitation["id"]


async def originals(api, settings, album, owner, colors, *, visible=True):
    payload = [png(color) for color in colors]
    result = await submit(
        api, album, owner, [(f"fixture-{i}.png", item, "image/png") for i, item in enumerate(payload)], visible=visible,
    )
    assert result.status_code == 202, result.text
    drain(settings)
    return payload


def read_files(response):
    assert response.status_code == 200
    assert response.headers["content-disposition"].startswith("attachment;")
    assert response.headers["cache-control"] == "no-store"
    with ZipFile(BytesIO(response.content)) as zip_file:
        assert all(name.startswith("foto-") and name.endswith((".png", ".jpg")) for name in zip_file.namelist())
        return [zip_file.read(name) for name in zip_file.namelist()]


@pytest.mark.anyio
async def test_download_migration_preserves_existing_photos(database, identities):
    settings, admin_engine, config = database
    async with runtime(settings) as api:
        access, _, _, album = await album_fixture(api, settings, identities)
        await originals(api, settings, album, access["admin_a"], ["green"])
    with admin_engine.connect() as db:
        old = db.execute(text("SELECT id, object_prefix, sha256 FROM photos WHERE album_id = :album"), {"album": album}).one()
    migrate(config, "0006_drive_import", command.downgrade)
    try:
        with admin_engine.connect() as db:
            assert db.scalar(text("SELECT to_regclass('photo_downloads') IS NULL"))
            assert db.execute(text("SELECT id, object_prefix, sha256 FROM photos WHERE album_id = :album"), {"album": album}).one() == old
    finally:
        migrate(config, "head")
    with admin_engine.connect() as db:
        merged = db.execute(text("""SELECT id, object_prefix, sha256, participant_downloadable, download_revision
            FROM photos WHERE album_id = :album"""), {"album": album}).one()
        assert tuple(merged) == (*old, False, 0)


@pytest.mark.anyio
async def test_download_isolation_original_bytes_zip_split_retry_revocation_and_cleanup(database, identities):
    base, admin_engine, _ = database
    settings = base.model_copy(update={"download_zip_max_photos": 2, "download_zip_max_bytes": 1024 * 1024})
    worker_engine, storage = make_engine(settings), ObjectStorage(settings)
    try:
        async with runtime(settings) as api:
            access, event_a, event_b, album_a = await album_fixture(api, settings, identities)
            admin_a, admin_b, client_a, client_b = [access[name] for name in ("admin_a", "admin_b", "client", "other")]
            album_b_result = await api.post(f"{BASE}/events/{event_b}/albums", headers=admin_b, json={"title": "Fixture B"})
            assert album_b_result.status_code == 201
            album_b = album_b_result.json()["id"]
            grant_id = await redeem(api, event_a, admin_a, client_a)
            await redeem(api, event_b, admin_b, client_b)
            files_a = await originals(api, settings, album_a, admin_a, ["orange", "blue", "white"])
            await originals(api, settings, album_a, admin_a, ["red"], visible=False)
            await originals(api, settings, album_b, admin_b, ["black"])
            photo_list = f"{BASE}/albums/{album_a}/photos"
            permission_path = f"{BASE}/albums/{album_a}/download-permissions"
            downloads_path = f"{BASE}/albums/{album_a}/downloads"
            participant = (await api.get(photo_list, headers=client_a)).json()["items"]
            ids = [photo["id"] for photo in participant]
            assert len(participant) == 3 and all(not photo["can_download"] for photo in participant)
            managed = (await api.get(photo_list, params={"scope": "managed"}, headers=admin_a)).json()["items"]
            private = next(photo["id"] for photo in managed if not photo["participant_visible"])
            other = (await api.get(f"{BASE}/albums/{album_b}/photos", headers=client_b)).json()["items"][0]["id"]

            for principal, own, foreign in [(client_a, event_a, event_b), (client_b, event_b, event_a)]:
                events = (await api.get(f"{BASE}/events", headers=principal, params={"scope": "participant"})).json()["items"]
                assert [entry["id"] for entry in events] == [own]
                assert (await api.get(f"{BASE}/events/{foreign}", headers=principal)).status_code == 404
                for route in ("admin", "superadmin"):
                    assert (await api.get(f"{BASE}/auth/portals/{route}", headers=principal)).status_code == 403
            assert (await api.get(photo_list, headers=client_b)).status_code == 404
            assert (await api.get(f"{BASE}/albums/{album_b}/photos", headers=client_a)).status_code == 404
            thumbnail = f"{BASE}/photos/{ids[0]}/thumbnail"
            assert (await api.get(thumbnail, headers=client_a)).status_code == 200
            assert (await api.get(thumbnail)).status_code == 401
            assert (await api.get(f"{BASE}/photos/{private}/thumbnail", headers=client_a)).status_code == 404

            original = {"mode": "original", "photo_ids": [ids[0]]}
            assert (await api.post(downloads_path, headers=headers(settings), json=original)).status_code == 401
            assert (await api.post(downloads_path, headers=client_b, json=original)).status_code == 404
            assert (await api.post(downloads_path, headers=client_a, json=original)).status_code == 404
            grant = {"enabled": True, "acknowledge_metadata": True, "photo_ids": ids}
            assert (await api.patch(permission_path, headers=admin_a, json={**grant, "photo_ids": [ids[0], other]})).status_code == 404
            assert (await api.patch(permission_path, headers=admin_a, json={**grant, "photo_ids": [private]})).status_code == 422
            assert (await api.patch(permission_path, headers=admin_a, json={**grant, "acknowledge_metadata": False})).status_code == 422
            assert (await api.patch(permission_path, headers=admin_b, json=grant)).status_code == 404
            assert (await api.patch(permission_path, headers=client_a, json=grant)).status_code == 404
            assert (await api.patch(permission_path, headers=admin_a | {"Origin": "http://invalid.example.test"}, json=grant)).status_code == 403
            assert (await api.patch(permission_path, headers=admin_a, json=grant)).json() == {"updated": 3}
            assert {item["id"] for item in (await api.get(photo_list, headers=client_a)).json()["items"] if item["can_download"]} == set(ids)

            response = await api.post(downloads_path, headers=client_a, json=original)
            assert response.status_code == 202, response.text
            single = response.json()[0]
            original_path = f"{BASE}/downloads/{single['id']}/file"
            assert (await api.head(original_path, headers=client_a)).status_code == 204
            full = await api.get(original_path, headers=client_a)
            assert full.content in files_a and full.headers["content-type"] == "image/png"
            assert full.headers["content-length"] == str(len(full.content))
            assert (await api.get(original_path, headers=client_b)).status_code == 404
            assert (await api.get(original_path)).status_code == 401

            created = await api.post(downloads_path, headers=client_a, json={"mode": "album"})
            assert created.status_code == 202, created.text
            parts = created.json()
            assert [part["total"] for part in parts] == [2, 1]
            def path(job):
                return f"{BASE}/downloads/{job['id']}"
            assert (await api.get(path(parts[0]) + "/file", headers=client_a)).status_code == 409
            for _ in parts:
                run_downloads(worker_engine, storage, settings.app_env)
            combined = []
            for part in parts:
                status = (await api.get(path(part), headers=client_a)).json()
                assert status["status"] == "ready" and status["progress"] == part["total"]
                combined.extend(read_files(await api.get(path(part) + "/file", headers=client_a)))
            assert sorted(combined) == sorted(files_a)
            anonymous = make_s3_client(settings, signed=False)
            try:
                with pytest.raises(ClientError):
                    anonymous.get_object(Bucket=settings.s3_bucket, Key=archive_key(settings.app_env, UUID(parts[0]["id"]), 1))
            finally:
                anonymous.close()

            # A missing object transitions the real worker to failed, then retry rebuilds the ZIP.
            chosen = await api.post(downloads_path, headers=client_a, json={"mode": "selection", "photo_ids": ids[:2]})
            assert chosen.status_code == 202
            retry_job = chosen.json()[0]
            with Session(admin_engine) as db:
                photo = db.get(Photo, UUID(ids[0]))
                source_key = photo.object_prefix + "original"
                mime = photo.mime
            storage.delete(source_key)
            try:
                run_downloads(worker_engine, storage, settings.app_env)
                failed = (await api.get(path(retry_job), headers=client_a)).json()
                assert failed["status"] == "failed" and failed["can_retry"]
            finally:
                storage.put(source_key, BytesIO(full.content), mime)
            assert (await api.post(path(retry_job) + "/retry", headers=client_a)).status_code == 202
            run_downloads(worker_engine, storage, settings.app_env)
            assert len(read_files(await api.get(path(retry_job) + "/file", headers=client_a))) == 2

            # Deny already-prepared parts and originals after a photo is revoked, even after re-granting.
            assert (await api.patch(permission_path, headers=admin_a, json={"enabled": False, "photo_ids": ids[:1]})).status_code == 200
            assert (await api.get(thumbnail, headers=client_a)).status_code == 200
            assert (await api.get(original_path, headers=client_a)).status_code == 404
            assert (await api.get(path(parts[0]) + "/file", headers=client_a)).status_code == 404
            assert (await api.patch(permission_path, headers=admin_a, json={**grant, "photo_ids": ids[:1]})).status_code == 200
            assert (await api.get(path(parts[0]) + "/file", headers=client_a)).status_code == 404

            queued = await api.post(downloads_path, headers=client_a, json={"mode": "selection", "photo_ids": ids[1:]})
            assert queued.status_code == 202
            assert (await api.delete(f"{BASE}/events/{event_a}/invitations/{grant_id}", headers=admin_a)).status_code == 204
            run_downloads(worker_engine, storage, settings.app_env)
            with Session(admin_engine) as db:
                row = db.get(PhotoDownload, UUID(queued.json()[0]["id"]))
                assert row.status == "failed" and row.error_code == "permission_changed"
            assert (await api.get(path(parts[1]) + "/file", headers=client_a)).status_code == 404

            with Session(admin_engine) as db, db.begin():
                for part in [single, *parts, retry_job, *queued.json()]:
                    db.get(PhotoDownload, UUID(part["id"])).expires_at = now_utc() - timedelta(seconds=1)
                assert db.scalar(select(AuditLog).where(
                    AuditLog.action == "photo.download_revoked", AuditLog.reason == ids[0],
                )) is not None
            assert (await api.get(path(parts[0]), headers=client_a)).status_code == 410
            run_downloads(worker_engine, storage, settings.app_env)
            with pytest.raises(ClientError):
                storage.check_object(archive_key(settings.app_env, UUID(parts[0]["id"]), 1))
            with Session(admin_engine) as db:
                assert db.get(PhotoDownload, UUID(parts[0]["id"])) is None
            assert (await api.post(f"{BASE}/auth/logout", headers=client_a)).status_code == 204
            assert (await api.get(f"{BASE}/events", headers=client_a)).status_code == 401
    finally:
        storage.close()
        worker_engine.dispose()


@pytest.mark.anyio
async def test_cancel_album_zips_during_storage_write(database, identities, monkeypatch):
    settings, admin_engine, _ = database
    engine, storage = make_engine(settings), ObjectStorage(settings)
    upload_started, release_upload = Event(), Event()
    store_archive = storage.put_archive
    try:
        async with runtime(settings) as api:
            access, event_id, foreign_event, album = await album_fixture(api, settings, identities)
            admin, owner, other = [access[name] for name in ("admin_a", "client", "other")]
            await redeem(api, event_id, admin, owner)
            await redeem(api, event_id, admin, other)
            sibling_result = await api.post(f"{BASE}/events/{event_id}/albums", headers=admin, json={"title": "Sibling album"})
            assert sibling_result.status_code == 201
            sibling = sibling_result.json()["id"]
            foreign_result = await api.post(f"{BASE}/events/{foreign_event}/albums", headers=access["admin_b"], json={"title": "Foreign album"})
            assert foreign_result.status_code == 201
            foreign = foreign_result.json()["id"]
            source, = await originals(api, settings, album, admin, ["orange"])
            await originals(api, settings, sibling, admin, ["purple"])

            async def allow_original(album_id):
                listing = await api.get(f"{BASE}/albums/{album_id}/photos", headers=owner)
                photo, = listing.json()["items"]
                granted = await api.patch(f"{BASE}/albums/{album_id}/download-permissions", headers=admin, json={
                    "enabled": True, "acknowledge_metadata": True, "photo_ids": [photo["id"]],
                })
                assert granted.status_code == 200
                return photo["id"]

            photo_id = await allow_original(album)
            await allow_original(sibling)
            album_path = f"{BASE}/albums/{album}/downloads"
            cancel_path = f"{album_path}/cancel"

            async def request_job(album_id, who, body):
                response = await api.post(f"{BASE}/albums/{album_id}/downloads", headers=who, json=body)
                assert response.status_code == 202, response.text
                job, = response.json()
                return job["id"]

            def job_path(job_id):
                return f"{BASE}/downloads/{job_id}"

            def key(job_id):
                return archive_key(settings.app_env, UUID(job_id), 1)

            original = await request_job(album, owner, {"mode": "original", "photo_ids": [photo_id]})
            ready = await request_job(album, owner, {"mode": "album"})
            other_owner = await request_job(album, other, {"mode": "album"})
            other_album = await request_job(sibling, owner, {"mode": "album"})
            for _ in range(3):
                run_downloads(engine, storage, settings.app_env)
            storage.check_object(key(ready))
            assert (await api.get(job_path(ready), headers=owner)).json()["status"] == "ready"

            assert (await api.post(cancel_path, headers=headers(settings))).status_code == 401
            assert (await api.post(cancel_path, headers=owner | {"Origin": "https://outside.example.test"})).status_code == 403
            assert (await api.post(f"{BASE}/albums/{foreign}/downloads/cancel", headers=owner)).status_code == 404
            running = await request_job(album, owner, {"mode": "album"})

            def pause_write(object_key, stream):
                assert object_key == key(running)
                upload_started.set()
                if not release_upload.wait(12):
                    raise OSError("Test did not release storage write")
                store_archive(object_key, stream)

            monkeypatch.setattr(storage, "put_archive", pause_write)
            worker = asyncio.create_task(asyncio.to_thread(run_downloads, engine, storage, settings.app_env))
            try:
                assert await asyncio.to_thread(upload_started.wait, 10)
                assert (await api.get(job_path(running), headers=owner)).json()["status"] == "running"
                queued = await request_job(album, owner, {"mode": "album"})
                assert (await api.get(job_path(queued), headers=owner)).json()["status"] == "queued"

                assert (await api.post(cancel_path, headers=owner)).status_code == 204
                assert (await api.post(cancel_path, headers=owner)).status_code == 204
                for job_id in (ready, running, queued):
                    status = await api.get(job_path(job_id), headers=owner)
                    assert status.status_code == 410 and status.json()["error"]["code"] == CANCELLED
                    for method, suffix in (("HEAD", "/file"), ("GET", "/file"), ("POST", "/retry")):
                        assert (await api.request(method, job_path(job_id) + suffix, headers=owner)).status_code == 410
                assert (await api.get(job_path(ready), headers=other)).status_code == 404
                full = await api.get(job_path(original) + "/file", headers=owner)
                assert full.status_code == 200 and full.content == source
                assert read_files(await api.get(job_path(other_owner) + "/file", headers=other)) == [source]
                assert len(read_files(await api.get(job_path(other_album) + "/file", headers=owner))) == 1
                with Session(admin_engine) as db:
                    cancelled = db.get(PhotoDownload, UUID(running))
                    assert (cancelled.status, cancelled.error_code) == ("running", CANCELLED)
                    assert db.get(PhotoDownload, UUID(queued)).attempts == 0
                with Session(engine) as db:
                    clean_expired(db, storage, settings.app_env)
                with Session(admin_engine) as db:
                    assert db.get(PhotoDownload, UUID(running)).status == "running"
            finally:
                release_upload.set()
                await worker
                monkeypatch.setattr(storage, "put_archive", store_archive)

            with Session(admin_engine) as db:
                cancelled = db.get(PhotoDownload, UUID(running))
                assert (cancelled.status, cancelled.error_code) == ("failed", CANCELLED)
                photo = db.get(Photo, UUID(photo_id))
                assert photo.participant_downloadable and photo.participant_visible
                original_key = photo.object_prefix + "original"
            with pytest.raises(ClientError):
                storage.check_object(key(running))
            with Session(engine) as db:
                clean_expired(db, storage, settings.app_env)
            with pytest.raises(ClientError):
                storage.check_object(key(ready))
            assert storage.read(original_key) == source
            for job_id in (ready, running, queued):
                assert (await api.get(job_path(job_id) + "/file", headers=owner)).status_code == 404
            with Session(admin_engine) as db:
                audit = db.scalars(select(AuditLog).where(
                    AuditLog.action == "photo.download_cancelled", AuditLog.reason.in_((ready, running, queued)),
                )).all()
                assert sorted(entry.reason for entry in audit) == sorted((ready, running, queued))

            new = await request_job(album, owner, {"mode": "album"})
            run_downloads(engine, storage, settings.app_env)
            assert read_files(await api.get(job_path(new) + "/file", headers=owner)) == [source]
    finally:
        storage.close()
        engine.dispose()


@pytest.mark.anyio
async def test_zip_requests_keep_independent_nine_three_and_one_photo_snapshots(database, identities):
    settings, admin_engine, _ = database
    engine, storage = make_engine(settings), ObjectStorage(settings)
    try:
        async with runtime(settings) as api:
            access, event_id, _, album = await album_fixture(api, settings, identities)
            admin, client = access["admin_a"], access["client"]
            await redeem(api, event_id, admin, client)
            source = await originals(api, settings, album, admin, [
                "red", "green", "blue", "orange", "yellow", "purple", "cyan", "white",
            ])
            jpeg = BytesIO()
            with Image.new("RGB", (48, 32), "black") as image:
                image.save(jpeg, format="JPEG")
            uploaded = await submit(api, album, admin, [("original.jpg", jpeg.getvalue(), "image/jpeg")], visible=True)
            assert uploaded.status_code == 202
            drain(settings)
            source.append(jpeg.getvalue())
            with Session(admin_engine) as db:
                by_digest = {sha256(content).hexdigest(): content for content in source}
                snapshots = {
                    str(photo.id): by_digest[photo.sha256]
                    for photo in db.scalars(select(Photo).where(Photo.album_id == album).order_by(Photo.id))
                }
            ids = list(snapshots)
            allowed = await api.patch(f"{BASE}/albums/{album}/download-permissions", headers=admin, json={
                "enabled": True, "acknowledge_metadata": True, "photo_ids": ids,
            })
            assert allowed.status_code == 200
            path = f"{BASE}/albums/{album}/downloads"
            payloads = [("album", []), ("selection", ids[2:5]), ("selection", ids[-1:])]
            jobs = []
            for mode, photo_ids in payloads:
                response = await api.post(path, headers=client, json={"mode": mode, "photo_ids": photo_ids})
                assert response.status_code == 202, response.text
                job, = response.json()
                assert job["status"] == "queued"
                jobs.append(job)
            assert [job["total"] for job in jobs] == [9, 3, 1]
            assert len({job["id"] for job in jobs}) == 3
            for _ in jobs:
                run_downloads(engine, storage, settings.app_env)
            for job, (_, selected) in zip(jobs, payloads, strict=True):
                files = await api.get(f"{BASE}/downloads/{job['id']}/file", headers=client)
                assert sorted(read_files(files)) == sorted(snapshots[photo_id] for photo_id in (selected or ids))
    finally:
        storage.close()
        engine.dispose()


@pytest.mark.anyio
async def test_individual_zip_cancellation_history_and_submission_replay(database, identities, monkeypatch):
    settings, admin_engine, _ = database
    engine, storage = make_engine(settings), ObjectStorage(settings)
    writing, release = Event(), Event()
    store_archive = storage.put_archive
    try:
        async with runtime(settings) as api:
            access, event_id, _, album = await album_fixture(api, settings, identities)
            admin, owner, other = [access[name] for name in ("admin_a", "client", "other")]
            await redeem(api, event_id, admin, owner)
            await redeem(api, event_id, admin, other)
            files = await originals(api, settings, album, admin, ["cyan", "yellow"])
            base = f"{BASE}/albums/{album}"
            path = f"{base}/downloads"
            photos = (await api.get(f"{base}/photos", headers=owner)).json()["items"]
            ids = [photo["id"] for photo in photos]
            assert (await api.patch(f"{base}/download-permissions", headers=admin, json={
                "enabled": True, "acknowledge_metadata": True, "photo_ids": ids,
            })).status_code == 200

            async def create(who, mode="album", selected=None):
                result = await api.post(path, headers=who, json={"mode": mode, "photo_ids": selected or []})
                assert result.status_code == 202, result.text
                job, = result.json()
                return job["id"]

            def resource(job_id, suffix=""):
                return f"{BASE}/downloads/{job_id}{suffix}"

            replay = owner | {"Idempotency-Key": str(uuid4())}
            ready = await create(replay, "selection", ids)
            assert await create(replay, "selection", ids[::-1]) == ready
            conflict = await api.post(path, headers=replay, json={"mode": "selection", "photo_ids": ids[:1]})
            assert conflict.status_code == 409 and conflict.json()["error"]["code"] == "download_key_conflict"
            other_job = await create(other | {"Idempotency-Key": replay["Idempotency-Key"]})
            assert other_job != ready
            original = await create(owner, "original", ids[:1])
            for _ in range(2):
                run_downloads(engine, storage, settings.app_env)
            assert (await api.get(resource(ready), headers=owner)).json()["status"] == "ready"
            assert [item["id"] for item in (await api.get(path, headers=other)).json()["items"]] == [other_job]
            assert (await api.get(path, headers=headers(settings))).status_code == 401
            assert (await api.get(path, headers=access["admin_b"])).status_code == 404
            assert (await api.get(path, headers=owner, params={"after": "bad"})).status_code == 422
            assert (await api.post(resource(ready, "/cancel"), headers=other)).status_code == 404
            assert (await api.post(resource(original, "/cancel"), headers=owner)).status_code == 404
            assert (await api.post(resource(ready, "/cancel"), headers=owner | {"Origin": "http://cross.example.test"})).status_code == 403

            running = await create(owner)

            def pause_archive(key, stream):
                assert key == archive_key(settings.app_env, UUID(running), 1)
                writing.set()
                if not release.wait(12):
                    raise OSError("Test did not release archive write")
                store_archive(key, stream)

            monkeypatch.setattr(storage, "put_archive", pause_archive)
            worker = asyncio.create_task(asyncio.to_thread(run_downloads, engine, storage, settings.app_env))
            try:
                assert await asyncio.to_thread(writing.wait, 10)
                queued = await create(owner)
                assert (await api.get(resource(running), headers=owner)).json()["status"] == "running"
                assert (await api.get(resource(queued), headers=owner)).json()["status"] == "queued"
                before = (await api.get(path, headers=owner, params={"limit": 1})).json()
                assert [item["id"] for item in before["items"]] == [queued]
                assert (await api.post(resource(queued, "/cancel"), headers=owner)).status_code == 204
                next_page = (await api.get(path, headers=owner, params={"after": before["next"]})).json()
                assert [item["id"] for item in next_page["items"]] == [running, ready]
                assert (await api.post(resource(ready, "/cancel"), headers=owner)).status_code == 204
                assert (await api.post(resource(ready, "/cancel"), headers=owner)).status_code == 204
                assert (await api.head(resource(ready, "/file"), headers=owner)).status_code == 410
                assert (await api.get(resource(running), headers=owner)).json()["status"] == "running"
                assert (await api.post(resource(running, "/cancel"), headers=owner)).status_code == 204
                assert sorted(read_files(await api.get(resource(other_job, "/file"), headers=other))) == sorted(files)
                assert (await api.get(resource(original, "/file"), headers=owner)).content in files
            finally:
                release.set()
                await worker
                monkeypatch.setattr(storage, "put_archive", store_archive)
            with Session(engine) as db:
                clean_expired(db, storage, settings.app_env)
            for cancelled in (ready, running, queued):
                with pytest.raises(ClientError):
                    storage.check_object(archive_key(settings.app_env, UUID(cancelled), 1))
                assert (await api.get(resource(cancelled, "/file"), headers=owner)).status_code == 404
            gone = await api.post(path, headers=replay, json={"mode": "selection", "photo_ids": ids})
            assert gone.status_code == 410 and gone.json()["error"]["code"] == "download_replay_unavailable"
            with Session(admin_engine) as db:
                logs = db.scalars(select(AuditLog).where(
                    AuditLog.action == "photo.download_cancelled", AuditLog.reason.in_([ready, running, queued]),
                )).all()
                assert len(logs) == 3

            fresh = await create(owner, "selection", ids[:1])
            run_downloads(engine, storage, settings.app_env)
            assert (await api.post(f"{BASE}/auth/logout", headers=owner)).status_code == 204
            assert (await api.get(path, headers=owner)).status_code == 401
            token = token_urlsafe(32)
            with Session(admin_engine) as db, db.begin():
                old_owner = db.get(PhotoDownload, UUID(fresh)).owner_id
                db.add(WebSession(user_id=old_owner, token_digest=token_digest(token),
                                  created_at=now_utc(), expires_at=now_utc() + timedelta(minutes=5)))
            new_session = headers(settings, token)
            assert [item["id"] for item in (await api.get(path, headers=new_session)).json()["items"]] == [fresh]
            assert len(read_files(await api.get(resource(fresh, "/file"), headers=new_session))) == 1
            assert (await api.patch(f"{base}/download-permissions", headers=admin, json={
                "enabled": False, "photo_ids": ids[:1],
            })).status_code == 200
            assert (await api.get(path, headers=new_session)).json()["items"] == []
            assert (await api.get(resource(fresh, "/file"), headers=new_session)).status_code == 404
    finally:
        storage.close()
        engine.dispose()
