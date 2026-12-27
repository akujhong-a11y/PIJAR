from datetime import datetime
from hashlib import sha256
from threading import BoundedSemaphore
from typing import Annotated
from uuid import NAMESPACE_URL, UUID, uuid4, uuid5

from anyio import CancelScope, to_thread
from fastapi import APIRouter, Header, Query, Request
from fastapi.responses import Response, StreamingResponse
from sqlalchemy import func, select, text, tuple_, update

from app.api.catalog import record, write
from app.api.photos import album_in_scope
from app.models.catalog import Album
from app.models.photos import Photo, PhotoDownload
from app.schemas.photos import DownloadCreate, DownloadPage, DownloadPermission, DownloadView
from app.security.auth_errors import AuthError
from app.security.permissions import Current, DB
from app.security.web_session import now_utc
from app.services.catalog import missing
from app.services.photo_downloads import (
    BLOCK_SIZE, CANCELLED, LIFETIME, MAX_ATTEMPTS, MAX_PARTS, allowed_photos, archive_key,
    authorized_manifest, chunks, download_grant, original_filename,
)
from app.services.photo_jobs import STORAGE_ERRORS

router = APIRouter(prefix="/api/v1", tags=["participant downloads"])
delivery_slots = BoundedSemaphore(4)
QUEUE_LOCK = 80807
ACTIVE = ("queued", "running")
MAX_SELECTION = 1000
REPLAY_SECONDS = 3600


def reject(status: int, code: str, message: str) -> AuthError:
    return AuthError(status, code, message)


def charge(request: Request, owner_id: UUID, action: str, maximum: int) -> None:
    key = f"pijar:download:{action}:{owner_id}"
    with request.app.state.redis.pipeline() as pipe:
        count, _ = pipe.incr(key).expire(key, 60, nx=True).execute()
    if count > maximum:
        raise AuthError(429, "rate_limited", "Try again shortly", {"Retry-After": "60"})


def download_view(job: PhotoDownload) -> DownloadView:
    return DownloadView(
        id=job.id, mode=job.mode, status=job.status, total=len(job.manifest), progress=job.progress,
        can_retry=job.status == "failed" and job.attempts < MAX_ATTEMPTS,
        error_code=job.error_code, expires_at=job.expires_at,
    )


def lookup(db: DB, owner_id: UUID, download_id: UUID, *, lock=False):
    query = select(PhotoDownload).where(
        PhotoDownload.id == download_id, PhotoDownload.owner_id == owner_id,
    )
    job = db.scalar(query.with_for_update() if lock else query)
    if job is None:
        raise missing()
    if job.error_code == CANCELLED:
        raise reject(410, CANCELLED, "Download was cancelled")
    if job.expires_at <= now_utc():
        raise reject(410, "download_expired", "Download has expired")
    photos = authorized_manifest(db, job)
    if photos is None:
        raise missing()
    return job, photos


def reserve_zip_slots(db: DB, owner_id: UUID, count: int, byte_size: int) -> None:
    db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": QUEUE_LOCK})
    live = PhotoDownload.expires_at > now_utc()
    retained, active, owned = db.execute(select(
        func.coalesce(func.sum(PhotoDownload.byte_size), 0),
        func.count().filter(live, PhotoDownload.status.in_(ACTIVE)),
        func.count().filter(live, PhotoDownload.status.in_(ACTIVE), PhotoDownload.owner_id == owner_id),
    ).where(
        PhotoDownload.mode == "zip",
        live | ((PhotoDownload.error_code == CANCELLED) & (PhotoDownload.attempts > 0)),
    )).one()
    if active + count > 24 or owned + count > MAX_PARTS or retained + byte_size > 4 * 1024**3:
        raise reject(429, "download_busy", "Archive queue is temporarily full")


def live_zip_jobs(album: Album, owner_id: UUID):
    return (
        PhotoDownload.owner_id == owner_id, PhotoDownload.album_id == album.id,
        PhotoDownload.event_id == album.event_id, PhotoDownload.org_id == album.org_id,
        PhotoDownload.mode == "zip", PhotoDownload.expires_at > now_utc(),
        PhotoDownload.error_code.is_distinct_from(CANCELLED),
    )


def eligible_jobs(db: DB, album: Album, owner_id: UUID, jobs: list[PhotoDownload]) -> list[PhotoDownload]:
    ids = {UUID(photo_id) for job in jobs for photo_id in job.manifest}
    if not ids:
        return []
    revisions = {
        str(photo_id): revision
        for photo_id, revision in db.execute(
            allowed_photos(owner_id, album.org_id, album.event_id, album.id)
            .where(Photo.id.in_(ids)).with_only_columns(Photo.id, Photo.download_revision),
        )
    }
    return [
        job for job in jobs
        if job.manifest and all(revisions.get(key) == revision for key, revision in job.manifest.items())
    ]


def zip_part_id(owner_id: UUID, album_id: UUID, key: UUID, index: int) -> UUID:
    return uuid5(NAMESPACE_URL, f"pijar:zip:{owner_id}:{album_id}:{key}:{index}")


def replay_jobs(db: DB, album: Album, owner_id: UUID, grant: UUID, key: UUID, count: int) -> list[DownloadView]:
    ids = [zip_part_id(owner_id, album.id, key, index) for index in range(count)]
    jobs = list(db.scalars(select(PhotoDownload).where(
        *live_zip_jobs(album, owner_id), PhotoDownload.invitation_id == grant,
        PhotoDownload.id.in_(ids),
    )))
    by_id = {job.id: job for job in eligible_jobs(db, album, owner_id, jobs)}
    if not by_id:
        raise reject(410, "download_replay_unavailable", "No archive from this request is still available")
    return [download_view(by_id[job_id]) for job_id in ids if job_id in by_id]


@router.patch("/albums/{album_id}/download-permissions", dependencies=write)
def set_permissions(body: DownloadPermission, request: Request, db: DB, principal: Current, album_id: UUID):
    album = album_in_scope(db, principal, album_id, "managed", lock=True)
    charge(request, principal.user.id, "permissions", 30)
    ids = set(body.photo_ids)
    photos = list(db.scalars(select(Photo).where(
        Photo.album_id == album.id, Photo.event_id == album.event_id, Photo.org_id == album.org_id,
        Photo.id.in_(ids), Photo.status == "ready",
    )))
    if len(photos) != len(ids):
        raise missing()
    if body.enabled and (not body.acknowledge_metadata or any(not photo.participant_visible for photo in photos)):
        raise reject(422, "download_permission_confirmation", "Share all selected photos and acknowledge original metadata")
    for photo in photos:
        if photo.participant_downloadable != body.enabled:
            photo.participant_downloadable = body.enabled
            photo.download_revision += 1
            action = "photo.download_granted" if body.enabled else "photo.download_revoked"
            record(db, request, principal, action, album.org_id, photo.id)
    db.commit()
    return {"updated": len(photos)}


@router.post("/albums/{album_id}/downloads", status_code=202, dependencies=write)
def create(
    body: DownloadCreate, request: Request, db: DB, principal: Current, album_id: UUID,
    idempotency_key: Annotated[UUID | None, Header(alias="Idempotency-Key")] = None,
) -> list[DownloadView]:
    album = album_in_scope(db, principal, album_id, "participant", lock=True)
    owner_id = principal.user.id
    grant = download_grant(db, owner_id, album.org_id, album.event_id)
    if grant is None:
        raise missing()
    ids = set(body.photo_ids)
    original = body.mode == "original"
    whole_album = body.mode == "album"
    if (original and len(ids) != 1) or (whole_album and ids) or (not whole_album and not ids):
        raise reject(422, "download_selection", "Choose eligible photos")
    key = idempotency_key if not original else None
    redis = request.app.state.redis
    if key is not None:
        reservation = f"pijar:zip:request:{owner_id}:{album.id}:{key}"
        fingerprint = sha256(f"{body.mode}:{','.join(sorted(map(str, ids)))}".encode()).hexdigest()
        previous = redis.get(reservation)
        if previous:
            stored_fingerprint, part_count = previous.decode("ascii").split(":")
            charge(request, owner_id, "zip_replay", 30)
            if stored_fingerprint != fingerprint:
                raise reject(409, "download_key_conflict", "ZIP request key was used for a different selection")
            return replay_jobs(db, album, owner_id, grant, key, int(part_count))
    charge(request, owner_id, "original" if original else "zip", 20 if original else 5)
    query = allowed_photos(owner_id, album.org_id, album.event_id, album.id)
    photos = list(db.scalars(query.limit(MAX_SELECTION + 1) if whole_album else query.where(Photo.id.in_(ids))))
    if not whole_album and len(photos) != len(ids):
        raise missing()
    if not photos:
        raise reject(409, "download_empty", "No original photos are currently available")
    settings = request.app.state.settings
    parts = [photos] if original else chunks(photos, settings.download_zip_max_photos, settings.download_zip_max_bytes)
    if parts is None:
        raise reject(413, "download_file_too_large", "An original exceeds the ZIP limit")
    if len(photos) > MAX_SELECTION or len(parts) > MAX_PARTS:
        raise reject(413, "download_split_selection", "Use a smaller selection from the album")
    if not original:
        reserve_zip_slots(db, owner_id, len(parts), sum(photo.byte_size + 512 for photo in photos) + 128 * len(parts))
    if key is not None:
        # Fence a replay even if every job has been swept or the HTTP response is lost.
        # Stable part IDs also prevent reusing the key while a job survives Redis eviction.
        possible_ids = [zip_part_id(owner_id, album.id, key, index) for index in range(MAX_PARTS)]
        existing = db.scalar(select(PhotoDownload.id).where(PhotoDownload.id.in_(possible_ids)).limit(1))
        if existing or not redis.set(reservation, f"{fingerprint}:{len(parts)}", ex=REPLAY_SECONDS, nx=True):
            raise reject(409, "download_key_conflict", "ZIP request key already exists")
    now = now_utc()
    jobs = [
        PhotoDownload(
            id=zip_part_id(owner_id, album.id, key, index) if key is not None else uuid4(),
            owner_id=owner_id, org_id=album.org_id, event_id=album.event_id,
            album_id=album.id, invitation_id=grant,
            manifest={str(photo.id): photo.download_revision for photo in part},
            mode="original" if original else "zip", status="ready" if original else "queued",
            progress=1 if original else 0, byte_size=sum(photo.byte_size for photo in part),
            expires_at=now + LIFETIME,
        )
        for index, part in enumerate(parts)
    ]
    db.add_all(jobs)
    for job in jobs:
        record(db, request, principal, "photo.download_requested", album.org_id, job.id)
    db.commit()
    return [download_view(job) for job in jobs]


@router.get("/albums/{album_id}/downloads")
def album_downloads(
    request: Request, db: DB, principal: Current, album_id: UUID,
    after: Annotated[str | None, Query(max_length=80)] = None,
    limit: Annotated[int, Query(ge=1, le=24)] = 12,
) -> DownloadPage:
    owner_id = principal.user.id
    album = album_in_scope(db, principal, album_id, "participant")
    charge(request, owner_id, "list", 60)
    grant = download_grant(db, owner_id, album.org_id, album.event_id)
    if grant is None:
        raise missing()
    query = select(PhotoDownload).where(*live_zip_jobs(album, owner_id), PhotoDownload.invitation_id == grant)
    if after is not None:
        try:
            created, job_id = after.split(",", 1)
            stamp = datetime.fromisoformat(created)
            if stamp.tzinfo is None:
                raise ValueError
            query = query.where(tuple_(PhotoDownload.created_at, PhotoDownload.id) < (stamp, UUID(job_id)))
        except ValueError:
            raise reject(422, "download_cursor", "Invalid archive cursor") from None
    rows = list(db.scalars(query.order_by(PhotoDownload.created_at.desc(), PhotoDownload.id.desc()).limit(limit + 1)))
    page = rows[:limit]
    cursor = f"{page[-1].created_at.isoformat()},{page[-1].id}" if len(rows) > limit else None
    return DownloadPage(items=[download_view(job) for job in eligible_jobs(db, album, owner_id, page)], next=cursor)


def cancel_zip_jobs(request: Request, db: DB, principal: Current, album: Album, download_id: UUID | None = None) -> Response:
    charge(request, principal.user.id, "cancel", 30)
    now = now_utc()
    query = update(PhotoDownload).where(*live_zip_jobs(album, principal.user.id))
    if download_id is not None:
        query = query.where(PhotoDownload.id == download_id)
    cancelled = db.scalars(query.values(error_code=CANCELLED, expires_at=now).returning(PhotoDownload.id)).all()
    for cancelled_id in cancelled:
        record(db, request, principal, "photo.download_cancelled", album.org_id, cancelled_id)
    db.commit()
    return Response(status_code=204)


@router.post("/albums/{album_id}/downloads/cancel", status_code=204, dependencies=write)
def cancel_album_downloads(request: Request, db: DB, principal: Current, album_id: UUID) -> Response:
    # Share the event lock with ZIP creation so a request is either cancelled or admitted afterwards.
    album = album_in_scope(db, principal, album_id, "participant", lock=True)
    return cancel_zip_jobs(request, db, principal, album)


@router.post("/downloads/{download_id}/cancel", status_code=204, dependencies=write)
def cancel_download(request: Request, db: DB, principal: Current, download_id: UUID) -> Response:
    job = db.scalar(select(PhotoDownload).where(
        PhotoDownload.id == download_id, PhotoDownload.owner_id == principal.user.id,
        PhotoDownload.mode == "zip",
    ))
    if job is None or job.album_id is None:
        raise missing()
    album = album_in_scope(db, principal, job.album_id, "participant", lock=True)
    if job.expires_at <= now_utc() and job.error_code != CANCELLED:
        raise reject(410, "download_expired", "Download has expired")
    return cancel_zip_jobs(request, db, principal, album, download_id)


@router.get("/downloads/{download_id}")
def status(db: DB, principal: Current, download_id: UUID) -> DownloadView:
    job, _ = lookup(db, principal.user.id, download_id)
    return download_view(job)


@router.post("/downloads/{download_id}/retry", status_code=202, dependencies=write)
def retry(request: Request, db: DB, principal: Current, download_id: UUID) -> DownloadView:
    job, _ = lookup(db, principal.user.id, download_id, lock=True)
    if job.status in ACTIVE:
        return download_view(job)
    if job.status != "failed" or job.attempts >= MAX_ATTEMPTS:
        raise reject(409, "download_not_retryable", "This download cannot be retried")
    charge(request, principal.user.id, "zip", 5)
    reserve_zip_slots(db, principal.user.id, 1, 0)
    job.status = "queued"
    job.error_code = None
    job.progress = 0
    job.updated_at = now_utc()
    job.expires_at = job.updated_at + LIFETIME
    record(db, request, principal, "photo.download_retried", job.org_id, job.id)
    db.commit()
    return download_view(job)


class DownloadStream(StreamingResponse):
    def __init__(self, body, *, media_type: str, name: str, length: int):
        self.body_stream = body

        async def blocks():
            while block := await to_thread.run_sync(body.read, BLOCK_SIZE):
                yield block

        super().__init__(blocks(), media_type=media_type, headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "Content-Length": str(length),
            "X-Content-Type-Options": "nosniff",
        })

    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            delivery_slots.release()
            with CancelScope(shield=True):
                await to_thread.run_sync(self.body_stream.close)


def ready_file(request: Request, db: DB, principal: Current, download_id: UUID):
    job, photos = lookup(db, principal.user.id, download_id)
    if job.status != "ready":
        raise reject(409, "download_pending", "The file is not ready")
    if job.mode == "original":
        photo = photos[0]
        key, media_type, name = photo.object_prefix + "original", photo.mime, original_filename(photo)
    else:
        key = archive_key(request.app.state.settings.app_env, job.id, job.attempts)
        media_type, name = "application/zip", f"album-{job.id}.zip"
    return job, key, media_type, name


@router.head("/downloads/{download_id}/file")
def check_file(request: Request, db: DB, principal: Current, download_id: UUID) -> Response:
    _, key, _, _ = ready_file(request, db, principal, download_id)
    charge(request, principal.user.id, "check", 30)
    try:
        request.app.state.storage.check_object(key)
    except STORAGE_ERRORS:
        raise reject(503, "download_storage", "Private storage is temporarily unavailable") from None
    return Response(status_code=204)


@router.get("/downloads/{download_id}/file", response_class=StreamingResponse)
def file(request: Request, db: DB, principal: Current, download_id: UUID) -> StreamingResponse:
    job, key, media_type, name = ready_file(request, db, principal, download_id)
    charge(request, principal.user.id, "transfer", 30)
    length = job.byte_size
    record(db, request, principal, "photo.download_started", job.org_id, job.id)
    db.commit()
    if not delivery_slots.acquire(blocking=False):
        raise reject(429, "download_busy", "Transfer capacity is temporarily full")
    try:
        body = request.app.state.storage.open_stream(key)
    except STORAGE_ERRORS:
        delivery_slots.release()
        raise reject(503, "download_storage", "Private storage is temporarily unavailable") from None
    return DownloadStream(body, media_type=media_type, name=name, length=length)
