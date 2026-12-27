from hashlib import sha256
from uuid import UUID, uuid4

from anyio import CapacityLimiter, WouldBlock, fail_after
from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from sqlalchemy import case, func, select, text
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException, MultiPartParser
from starlette.requests import ClientDisconnect

from app.api.auth import rate_limit
from app.api.catalog import Limit, page, record, write
from app.models.catalog import Album, Event
from app.models.photos import Photo, UploadBatch
from app.schemas.catalog import Page, ReadScope
from app.schemas.photos import BatchView, ManagedPhotoView, PhotoView, PhotoVisibility
from app.security.auth_errors import AuthError
from app.security.permissions import Current, DB, current_principal
from app.security.web_session import now_utc
from app.services.catalog import get_event, missing, scoped_events
from app.services.image_input import (
    IMAGE_TYPES, MAX_ARCHIVE_BYTES, MAX_EXPANDED_BYTES, MAX_IMAGE_BYTES, MAX_IMAGE_FILES,
    MAX_REQUEST_BYTES, MIB, ZIP_TYPES, extension, image_type,
)
from app.services.photo_jobs import (
    ACTIVE, STORAGE_ERRORS, UPLOAD_LOCK, abandon, retryable,
)

router = APIRouter(prefix="/api/v1", tags=["photo ingestion"])
upload_slots = CapacityLimiter(2)
ORG_STORAGE_BUDGET = 2 * 1024 * MIB


def upload_error(status: int, code: str) -> AuthError:
    messages = {
        "upload_size": "File or request exceeds the upload limit",
        "upload_type": "File type or declared media type is not supported",
        "upload_fields": "Select files and confirm authority to process them",
        "upload_busy": "Upload capacity is temporarily full",
        "upload_quota": "Organization storage limit reached",
        "upload_unavailable": "Private storage is temporarily unavailable",
    }
    return AuthError(status, code, messages[code])


def album_in_scope(db: DB, principal: Current, album_id: UUID, scope: ReadScope, *, lock=False) -> Album:
    allowed = scoped_events(principal, scope).with_only_columns(Event.id)
    album = db.scalar(select(Album).where(Album.id == album_id, Album.event_id.in_(allowed)))
    if album is None:
        raise missing()
    if lock:
        get_event(db, principal, album.event_id, scope, lock=True)
        album = db.scalar(select(Album).where(Album.id == album_id))
        if album is None:
            raise missing()
    return album


def lock_capacity(db: DB, org_id: UUID, reserve: int) -> None:
    db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": UPLOAD_LOCK})
    active = UploadBatch.status.in_(ACTIVE)
    total, org_count = db.execute(select(
        func.count(), func.count().filter(UploadBatch.org_id == org_id),
    ).where(active)).one()
    if total >= 12 or org_count >= 2:
        raise upload_error(429, "upload_busy")
    unfinished = db.scalar(select(func.coalesce(func.sum(case(
        (UploadBatch.source == "zip", MAX_EXPANDED_BYTES), else_=UploadBatch.byte_size,
    )), 0)).where(UploadBatch.org_id == org_id, active | (UploadBatch.retry_until > now_utc())))
    stored = db.scalar(select(func.coalesce(func.sum(Photo.byte_size), 0)).where(Photo.org_id == org_id))
    if stored + unfinished + reserve > ORG_STORAGE_BUDGET:
        raise upload_error(409, "upload_quota")


async def bounded_body(request):
    size = 0
    try:
        with fail_after(60):
            async for chunk in request.stream():
                size += len(chunk)
                if size > MAX_REQUEST_BYTES:
                    raise MultiPartException("upload_size")
                yield chunk
    except (ClientDisconnect, TimeoutError) as exc:
        raise MultiPartException("upload_fields") from exc


def inspect_files(files: list[UploadFile], source: str, visible: bool):
    kinds = []
    total = 0
    fingerprint = sha256(f"{source}:{visible}".encode())
    for entry in files:
        maximum = MAX_ARCHIVE_BYTES if source == "zip" else MAX_IMAGE_BYTES
        if entry.size is None or not 0 < entry.size <= maximum:
            raise upload_error(413, "upload_size")
        header = entry.file.read(8)
        suffix = extension(entry.filename or "")
        declared = entry.content_type or "application/octet-stream"
        if source == "zip":
            if suffix != ".zip" or declared not in ZIP_TYPES or not header.startswith(b"PK\x03\x04"):
                raise upload_error(415, "upload_type")
            mime = "application/zip"
        else:
            mime = image_type(header)
            if mime is None or mime != IMAGE_TYPES.get(suffix) or declared not in {mime, "application/octet-stream"}:
                raise upload_error(415, "upload_type")
        kinds.append(mime)
        total += entry.size
        entry.file.seek(0)
        digest = sha256()
        for block in iter(lambda: entry.file.read(MIB), b""):
            digest.update(block)
        fingerprint.update(digest.digest())
        entry.file.seek(0)
    return kinds, total, fingerprint.hexdigest()


def receive_files(request, db, principal, album_id, source, key, form):
    entries = form.getlist("files")
    visible = form.get("participant_visible") == "true"
    if (
        not entries or not all(isinstance(entry, UploadFile) for entry in entries)
        or (source == "zip" and len(entries) != 1)
        or len(form.getlist("attest")) != 1 or form.get("attest") != "true"
        or len(form.getlist("participant_visible")) > 1
        or form.get("participant_visible") not in {None, "true", "false"}
        or set(form) - {"attest", "participant_visible", "files"}
    ):
        raise upload_error(422, "upload_fields")
    kinds, total, fingerprint = inspect_files(entries, source, visible)
    album = album_in_scope(db, principal, album_id, "managed", lock=True)
    batch = db.scalar(select(UploadBatch).where(
        UploadBatch.album_id == album_id, UploadBatch.uploader_id == principal.user.id, UploadBatch.client_key == key,
    ))
    if batch is not None:
        if batch.fingerprint != fingerprint:
            raise AuthError(409, "upload_key_conflict", "Upload key was used for different content")
        return BatchView.from_batch(batch)
    lock_capacity(db, album.org_id, MAX_EXPANDED_BYTES if source == "zip" else total)
    batch_id = uuid4()
    environment = request.app.state.settings.app_env
    batch = UploadBatch(
        id=batch_id, org_id=album.org_id, event_id=album.event_id, album_id=album.id,
        uploader_id=principal.user.id, client_key=key, fingerprint=fingerprint,
        source=source, file_types=kinds, byte_size=total, participant_visible=visible, status="receiving",
        stage_prefix=f"{environment}/photos/{album.org_id}/{album.event_id}/stage/{batch_id}/",
    )
    db.add(batch)
    record(db, request, principal, "upload.created", album.org_id, batch.id)
    db.commit()
    batch = db.get(UploadBatch, batch_id, with_for_update=True)
    storage = request.app.state.storage
    try:
        for index, entry in enumerate(entries):
            storage.put(batch.stage_prefix + str(index), entry.file, kinds[index])
    except STORAGE_ERRORS:
        abandon(db, batch, "staging_failed")
        db.commit()
        raise upload_error(503, "upload_unavailable") from None
    batch.status = "queued"
    batch.updated_at = now_utc()
    db.commit()
    return BatchView.from_batch(batch)


@router.post("/albums/{album_id}/uploads/{source}", status_code=202, dependencies=write)
async def upload(
    request: Request, db: DB, principal: Current, album_id: UUID, source: str,
) -> BatchView:
    if source not in {"images", "zip"}:
        raise missing()
    await run_in_threadpool(album_in_scope, db, principal, album_id, "managed")
    await run_in_threadpool(rate_limit, request, "photo_upload")
    try:
        key = UUID(request.headers.get("Idempotency-Key", ""))
    except ValueError:
        raise AuthError(422, "upload_key_required", "Provide an Idempotency-Key UUID") from None
    content_type = request.headers.get("Content-Type", "")
    if not content_type.lower().startswith("multipart/form-data;") or len(content_type) > 256:
        raise upload_error(415, "upload_type")
    length = request.headers.get("Content-Length")
    if length is not None and (not length.isdecimal() or int(length) > MAX_REQUEST_BYTES):
        raise upload_error(413, "upload_size")
    try:
        upload_slots.acquire_nowait()
    except WouldBlock:
        raise upload_error(429, "upload_busy") from None
    try:
        await run_in_threadpool(db.rollback)
        parser = MultiPartParser(request.headers, bounded_body(request), max_files=MAX_IMAGE_FILES, max_fields=2, max_part_size=32)
        try:
            form = await parser.parse()
        except MultiPartException as exc:
            if exc.message == "upload_size":
                raise upload_error(413, "upload_size") from None
            raise upload_error(422, "upload_fields") from None
        try:
            # Load the principal again after the bounded request body has arrived.
            fresh = await run_in_threadpool(current_principal, request, db)
            return await run_in_threadpool(receive_files, request, db, fresh, album_id, source, key, form)
        finally:
            await form.close()
    finally:
        upload_slots.release()


def batch_in_scope(db: DB, principal: Current, batch_id: UUID) -> UploadBatch:
    allowed = scoped_events(principal, "managed").with_only_columns(Event.id)
    batch = db.scalar(select(UploadBatch).where(UploadBatch.id == batch_id, UploadBatch.event_id.in_(allowed)))
    if batch is None or batch.source == "drive":
        raise missing()
    return batch


@router.get("/albums/{album_id}/uploads")
def batches(db: DB, principal: Current, album_id: UUID, after: UUID | None = None, limit: Limit = 15) -> Page[BatchView]:
    album_in_scope(db, principal, album_id, "managed")
    query = select(UploadBatch).where(UploadBatch.album_id == album_id, UploadBatch.source != "drive")
    if after:
        query = query.where(UploadBatch.id < after)
    items = db.scalars(query.order_by(UploadBatch.id.desc()).limit(limit + 1)).all()
    return Page(items=[BatchView.from_batch(item) for item in items[:limit]],
                next=items[limit - 1].id if len(items) > limit else None)


@router.get("/uploads/{batch_id}")
def batch_status(db: DB, principal: Current, batch_id: UUID) -> BatchView:
    return BatchView.from_batch(batch_in_scope(db, principal, batch_id))


@router.post("/uploads/{batch_id}/retry", status_code=202, dependencies=write)
def retry(request: Request, db: DB, principal: Current, batch_id: UUID) -> BatchView:
    batch = batch_in_scope(db, principal, batch_id)
    get_event(db, principal, batch.event_id, "managed", lock=True)
    db.refresh(batch, with_for_update=True)
    if batch.status in {"queued", "running"}:
        return BatchView.from_batch(batch)
    if not retryable(batch):
        raise AuthError(409, "upload_not_retryable", "This upload cannot be retried")
    lock_capacity(db, batch.org_id, 0)
    batch.status = "queued"
    batch.retry_until = None
    batch.updated_at = now_utc()
    record(db, request, principal, "upload.retried", batch.org_id, batch.id)
    db.commit()
    return BatchView.from_batch(batch)


@router.get("/albums/{album_id}/photos")
def photos(
    db: DB, principal: Current, album_id: UUID, scope: ReadScope = "participant",
    after: UUID | None = None, limit: Limit = 24,
) -> Page[ManagedPhotoView] | Page[PhotoView]:
    scope = "managed" if scope == "managed" else "participant"
    album_in_scope(db, principal, album_id, scope)
    query = select(Photo).where(Photo.album_id == album_id, Photo.status == "ready")
    if scope == "managed":
        return page(db, query, Photo, ManagedPhotoView, after, limit)
    return page(db, query.where(Photo.participant_visible.is_(True)), Photo, PhotoView, after, limit)


def photo_in_scope(db: DB, principal: Current, photo_id: UUID, scope: ReadScope) -> Photo:
    allowed = scoped_events(principal, scope).with_only_columns(Event.id)
    query = select(Photo).where(Photo.id == photo_id, Photo.event_id.in_(allowed), Photo.status == "ready")
    if scope != "managed":
        query = query.where(Photo.participant_visible.is_(True))
    photo = db.scalar(query)
    if photo is None:
        raise missing()
    return photo


@router.get("/photos/{photo_id}/thumbnail", response_class=Response)
def preview(
    request: Request, db: DB, principal: Current, photo_id: UUID, scope: ReadScope = "participant",
) -> Response:
    photo = photo_in_scope(db, principal, photo_id, "managed" if scope == "managed" else "participant")
    try:
        with request.app.state.storage.open(photo.object_prefix + "thumbnail") as stream:
            content = stream.read(512 * 1024 + 1)
    except STORAGE_ERRORS:
        raise upload_error(503, "upload_unavailable") from None
    if len(content) > 512 * 1024:
        raise upload_error(503, "upload_unavailable")
    return Response(content, media_type="image/jpeg", headers={"X-Content-Type-Options": "nosniff"})


@router.patch("/photos/{photo_id}", dependencies=write)
def visibility(
    body: PhotoVisibility, request: Request, db: DB, principal: Current, photo_id: UUID,
) -> ManagedPhotoView:
    photo = photo_in_scope(db, principal, photo_id, "managed")
    get_event(db, principal, photo.event_id, "managed", lock=True)
    db.refresh(photo)
    photo.participant_visible = body.participant_visible
    if not body.participant_visible and photo.participant_downloadable:
        photo.download_revision += 1
        photo.participant_downloadable = False
    record(db, request, principal, "photo.visibility_changed", photo.org_id, photo.id)
    db.commit()
    return ManagedPhotoView.model_validate(photo)
