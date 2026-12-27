from hashlib import sha256
from secrets import token_urlsafe
from threading import BoundedSemaphore, Lock
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator
from sqlalchemy import delete, func, select, tuple_
from sqlalchemy.dialects.postgresql import insert

from app.api.auth import rate_limit
from app.api.catalog import Limit, record, write
from app.api.photos import album_in_scope, lock_capacity
from app.models.drive import DriveGrant, DriveImport, DriveItem
from app.models.photos import UploadBatch
from app.schemas.catalog import Page
from app.schemas.photos import BatchView
from app.security.auth_errors import AuthError
from app.security.permissions import Current, DB, current_principal
from app.security.web_session import now_utc, token_digest
from app.services.auth_audit import audit
from app.services.catalog import missing
from app.services.drive_google import MAX_ITEMS, DriveFault, Reference, parse_link, valid_resource
from app.services.drive_jobs import JOB_LIFETIME, PREVIEW_LIFETIME, grant_for, job_grant
from app.services.image_input import MIB, InputRejected, thumbnail
from app.services.photo_jobs import ACTIVE, MAX_ATTEMPTS

router = APIRouter(prefix="/api/v1/drive", tags=["Google Drive"])
STATE_SECONDS = 600
MAX_IMPORT_BYTES = 200 * MIB
thumbnail_downloads = BoundedSemaphore(2)
thumbnail_decode = Lock()


class Flow(BaseModel):
    user_id: UUID
    session_id: UUID
    album_id: UUID
    verifier: str


class Picked(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,128}$")
    resource_key: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{1,128}$")


class Source(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["public", "authorized"]
    url: str | None = Field(default=None, min_length=1, max_length=1000)
    files: list[Picked] = Field(default_factory=list, max_length=20)

    @model_validator(mode="after")
    def check_source(self):
        if bool(self.url) == bool(self.files) or (self.files and self.mode != "authorized"):
            raise ValueError("Provide either a Drive URL or selected Drive files")
        return self


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[UUID] = Field(min_length=1, max_length=MAX_ITEMS)
    attest: StrictBool


class ItemView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    mime: str
    byte_size: int
    status: Literal["preview", "queued", "ready", "duplicate", "failed"]
    attempts: int
    error_code: str | None
    retryable: bool


class PreviewView(BaseModel):
    id: UUID
    items: list[ItemView]
    skipped: int
    truncated: bool


class JobView(BaseModel):
    id: UUID
    batch: BatchView
    can_retry: bool


class DetailView(JobView):
    items: list[ItemView]


def provider_error(error):
    return AuthError(error.status, error.code, "Google Drive request could not be completed",
                     {"Retry-After": str(error.delay)} if error.delay else None)


def connected_access(db, album, actor_id, provider):
    grant = grant_for(db, album.org_id, actor_id)
    if grant is None:
        raise AuthError(401, "drive_reconnect", "Connect Google Drive first")
    try:
        return grant, provider.access(grant.refresh_ciphertext)
    except DriveFault as error:
        raise provider_error(error) from None


@router.get("/albums/{album_id}/connection")
def connection_status(album_id: UUID, request: Request, db: DB, principal: Current):
    album = album_in_scope(db, principal, album_id, "managed")
    config = request.app.state.settings
    return {"oauth_enabled": config.drive_oauth_enabled,
            "public_enabled": bool(config.google_drive_api_key.get_secret_value()
                                   and config.google_drive_encryption_key.get_secret_value()),
            "picker_enabled": bool(config.drive_oauth_enabled and config.google_drive_picker_api_key
                                   and config.google_drive_project_number),
            "connected": grant_for(db, album.org_id, principal.user.id) is not None}


@router.post("/albums/{album_id}/connect", dependencies=write)
def connect(album_id: UUID, request: Request, db: DB, principal: Current):
    album_in_scope(db, principal, album_id, "managed")
    rate_limit(request, "drive_connect")
    if not request.app.state.settings.drive_oauth_enabled:
        raise AuthError(503, "drive_unconfigured", "Google Drive authorization is unavailable")
    state = token_urlsafe(32)
    flow = Flow(user_id=principal.user.id, session_id=principal.session.id, album_id=album_id, verifier=token_urlsafe(48))
    request.app.state.redis.set(f"pijar:drive:oauth:{token_digest(state)}", flow.model_dump_json(), ex=STATE_SECONDS)
    return {"url": request.app.state.drive.authorization_url(state, flow.verifier)}


@router.get("/oauth/callback", response_class=RedirectResponse, status_code=303)
def callback(request: Request, db: DB, principal: Current, state: str = "", code: str = "", error: str = ""):
    rate_limit(request, "drive_callback")
    restart = RedirectResponse("/admin/import/drive?drive=restart", status_code=303)
    if not valid_resource(state) or len(state) != 43:
        return restart
    redis = request.app.state.redis
    key = f"pijar:drive:oauth:{token_digest(state)}"
    stored = redis.get(key)
    if stored is None:
        return restart
    flow = Flow.model_validate_json(stored)
    if flow.user_id != principal.user.id or flow.session_id != principal.session.id or redis.getdel(key) is None:
        return restart
    try:
        album = album_in_scope(db, principal, flow.album_id, "managed")
    except AuthError:
        return restart
    target = f"/admin/import/drive?event={album.event_id}&album={album.id}&drive="
    provider = request.app.state.drive
    try:
        if error or not 0 < len(code) <= 4096:
            raise DriveFault("drive_oauth_denied", 400)
        token = provider.exchange(code, flow.verifier)
        if not token.refresh:
            raise DriveFault("drive_reconnect", 401)
        ciphertext = provider.encrypt(token.refresh)
    except DriveFault:
        audit(db, "drive.connect_failed", "failure", actor_id=principal.user.id,
              org_id=album.org_id, reason="drive_oauth_failed", request_id=request.state.request_id)
        db.commit()
        return RedirectResponse(target + "error", status_code=303)
    values = {"generation": uuid4(), "refresh_ciphertext": ciphertext}
    db.execute(insert(DriveGrant).values(org_id=album.org_id, user_id=principal.user.id, **values)
               .on_conflict_do_update(index_elements=[DriveGrant.org_id, DriveGrant.user_id], set_=values))
    record(db, request, principal, "drive.connected", album.org_id, album.id)
    db.commit()
    return RedirectResponse(target + "connected", status_code=303)


@router.delete("/albums/{album_id}/connection", dependencies=write)
def disconnect(album_id: UUID, request: Request, db: DB, principal: Current):
    album = album_in_scope(db, principal, album_id, "managed")
    grant = db.get(DriveGrant, (album.org_id, principal.user.id), with_for_update=True)
    revoked = True
    if grant is not None:
        revoked = request.app.state.drive.revoke(grant.refresh_ciphertext)
        db.delete(grant)
        record(db, request, principal, "drive.disconnected", album.org_id, album.id)
        db.commit()
    return {"provider_revoked": revoked}


@router.post("/albums/{album_id}/picker", dependencies=write)
def picker(album_id: UUID, request: Request, db: DB, principal: Current):
    album = album_in_scope(db, principal, album_id, "managed")
    rate_limit(request, "drive_picker")
    config = request.app.state.settings
    if not config.google_drive_picker_api_key or not config.google_drive_project_number:
        raise AuthError(503, "drive_picker_unconfigured", "Google Picker is unavailable")
    _, token = connected_access(db, album, principal.user.id, request.app.state.drive)
    return {"access_token": token.access, "expires_in": token.expires_in,
            "developer_key": config.google_drive_picker_api_key, "app_id": config.google_drive_project_number}


@router.post("/albums/{album_id}/preview", status_code=201, dependencies=write)
def preview(album_id: UUID, body: Source, request: Request, db: DB, principal: Current) -> PreviewView:
    album = album_in_scope(db, principal, album_id, "managed")
    rate_limit(request, "drive_preview")
    provider = request.app.state.drive
    config = request.app.state.settings
    if not config.google_drive_encryption_key.get_secret_value():
        raise AuthError(503, "drive_unconfigured", "Google Drive import is unavailable")
    try:
        refs = [parse_link(body.url)] if body.url else [Reference(item.id, item.resource_key) for item in body.files]
        grant, token = (connected_access(db, album, principal.user.id, provider)
                        if body.mode == "authorized" else (None, None))
        files, skipped, truncated = provider.preview(refs, token.access if token else None)
    except DriveFault as error:
        raise provider_error(error) from None
    now = now_utc()
    album = album_in_scope(db, principal, album_id, "managed", lock=True)
    draft_scope = (DriveImport.actor_id == principal.user.id, DriveImport.album_id == album.id, DriveImport.batch_id.is_(None))
    db.execute(delete(DriveImport).where(*draft_scope, DriveImport.expires_at <= now))
    if db.scalar(select(func.count()).select_from(DriveImport).where(*draft_scope)) >= 10:
        raise AuthError(429, "drive_preview_limit", "Wait before creating another preview")
    job = DriveImport(id=uuid4(), org_id=album.org_id, event_id=album.event_id, album_id=album.id,
                      actor_id=principal.user.id, grant_generation=grant.generation if grant else None,
                      expires_at=now + PREVIEW_LIFETIME)
    db.add(job)
    db.flush()
    items = [DriveItem(id=uuid4(), import_id=job.id, ordinal=index, source_id=entry.reference.id,
                       resource_key=provider.encrypt(key) if key else None, source_version=entry.version,
                       name=entry.name, mime=entry.mime, byte_size=entry.size, status="preview", attempts=0, retryable=False)
             for index, (entry, key) in enumerate(files, 1)]
    db.add_all(items)
    result = PreviewView(id=job.id, items=[ItemView.model_validate(item) for item in items], skipped=skipped, truncated=truncated)
    db.commit()
    return result


def job_in_scope(db, principal, identifier, *, lock=False):
    job = db.get(DriveImport, identifier)
    if job is None or (job.batch_id is None and job.actor_id != principal.user.id):
        raise missing()
    album_in_scope(db, principal, job.album_id, "managed", lock=lock)
    if lock:
        job = db.get(DriveImport, identifier, with_for_update=True, populate_existing=True)
        if job is None:
            raise missing()
    return job


def thumbnail_draft(db, principal, identifier):
    job = job_in_scope(db, principal, identifier)
    if job.batch_id is not None or job.expires_at <= now_utc():
        raise missing()
    return job


@router.get("/imports/{identifier}/items/{item_id}/thumbnail", response_class=Response,
            responses={200: {"content": {"image/jpeg": {}}}})
def preview_thumbnail(identifier: UUID, item_id: UUID, request: Request, db: DB, principal: Current):
    job = thumbnail_draft(db, principal, identifier)
    item = db.scalar(select(DriveItem).where(
        DriveItem.id == item_id, DriveItem.import_id == job.id, DriveItem.status == "preview",
    ))
    if item is None:
        raise missing()
    key = f"pijar:drive:thumbnail-rate:{principal.user.id}"
    with request.app.state.redis.pipeline() as pipeline:
        count, _ = pipeline.incr(key).expire(key, 60, nx=True).execute()
    if count > 2 * MAX_ITEMS:
        raise AuthError(429, "drive_rate_limit", "Wait before loading more photos", {"Retry-After": "60"})

    provider = request.app.state.drive
    try:
        grant = job_grant(db, job)
        ciphertext = grant.refresh_ciphertext if grant else None
        reference = Reference(item.source_id, provider.decrypt(item.resource_key) if item.resource_key else None)
        mime, size, version = item.mime, item.byte_size, item.source_version
        db.rollback()
        if not thumbnail_downloads.acquire(timeout=6):
            raise AuthError(503, "drive_unavailable", "Image preview is temporarily busy")
        try:
            access = provider.access(ciphertext).access if ciphertext else None
            data = provider.download(reference, access, mime=mime, size=size, version=version)
            with thumbnail_decode:
                _, _, image = thumbnail(data, mime)
        finally:
            thumbnail_downloads.release()
        # A session, draft, membership, or Drive grant can expire during download.
        fresh = current_principal(request, db)
        job_grant(db, thumbnail_draft(db, fresh, identifier))
    except DriveFault as error:
        raise provider_error(error) from None
    except InputRejected:
        raise AuthError(415, "invalid_image", "Image preview is not available") from None

    return Response(image, media_type="image/jpeg", headers={
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Content-Type-Options": "nosniff",
    })


def job_view(job, batch):
    return JobView(id=job.id, batch=BatchView.from_batch(batch), can_retry=False)


@router.post("/imports/{identifier}", status_code=202, dependencies=write)
def start(identifier: UUID, body: Selection, request: Request, db: DB, principal: Current) -> JobView:
    if not body.attest or len(body.items) != len(set(body.items)):
        raise AuthError(422, "drive_invalid_selection", "Select photos and confirm permission")
    job = job_in_scope(db, principal, identifier, lock=True)
    if job.actor_id != principal.user.id:
        raise missing()
    ids = sorted(str(item) for item in body.items)
    if job.batch_id:
        if ids != job.selection_ids:
            raise AuthError(409, "drive_selection_changed", "Create a new preview to change the selection")
        return job_view(job, db.get(UploadBatch, job.batch_id))
    if job.expires_at <= now_utc():
        raise AuthError(409, "drive_preview_expired", "Preview the Drive files again")
    try:
        job_grant(db, job)
    except DriveFault as error:
        raise provider_error(error) from None
    items = db.scalars(select(DriveItem).where(DriveItem.import_id == job.id, DriveItem.id.in_(body.items))).all()
    size = sum(item.byte_size for item in items)
    if len(items) != len(ids):
        raise AuthError(422, "drive_invalid_selection", "Choose photos from this preview")
    if size > MAX_IMPORT_BYTES:
        raise AuthError(413, "drive_import_size", "Use a smaller selection")
    lock_capacity(db, job.org_id, size)
    environment = request.app.state.settings.app_env
    batch = UploadBatch(id=job.id, org_id=job.org_id, event_id=job.event_id, album_id=job.album_id,
                        uploader_id=job.actor_id, client_key=job.id, fingerprint=sha256(",".join(ids).encode()).hexdigest(),
                        source="drive", file_types=[item.mime for item in items], byte_size=size, participant_visible=False,
                        status="queued", total=len(items), stage_prefix=f"{environment}/photos/{job.org_id}/{job.event_id}/stage/{job.id}/")
    db.add(batch)
    db.flush()
    job.batch_id, job.selection_ids, job.expires_at = batch.id, ids, now_utc() + JOB_LIFETIME
    for item in items:
        item.status = "queued"
    record(db, request, principal, "drive.queued", job.org_id, job.id)
    result = job_view(job, batch)
    db.commit()
    return result


@router.get("/albums/{album_id}/imports")
def history(album_id: UUID, db: DB, principal: Current, after: UUID | None = None, limit: Limit = 10) -> Page[JobView]:
    album_in_scope(db, principal, album_id, "managed")
    scope = (DriveImport.album_id == album_id, DriveImport.batch_id.is_not(None))
    query = select(DriveImport, UploadBatch).join(UploadBatch, UploadBatch.id == DriveImport.batch_id).where(*scope)
    if after:
        cursor = db.scalar(select(DriveImport).where(*scope, DriveImport.id == after))
        if cursor is None:
            raise missing()
        query = query.where(tuple_(DriveImport.created_at, DriveImport.id) < (cursor.created_at, cursor.id))
    rows = db.execute(query.order_by(DriveImport.created_at.desc(), DriveImport.id.desc()).limit(limit + 1)).all()
    return Page(items=[job_view(job, batch) for job, batch in rows[:limit]],
                next=rows[limit - 1][0].id if len(rows) > limit else None)


@router.get("/imports/{identifier}")
def detail(identifier: UUID, db: DB, principal: Current) -> DetailView:
    job = job_in_scope(db, principal, identifier)
    if job.batch_id is None:
        raise missing()
    items = db.scalars(select(DriveItem).where(DriveItem.import_id == job.id, DriveItem.status != "preview")
                       .order_by(DriveItem.ordinal)).all()
    batch = db.get(UploadBatch, job.batch_id)
    view = job_view(job, batch)
    return DetailView(id=view.id, batch=view.batch, items=[ItemView.model_validate(item) for item in items],
                      can_retry=batch.status not in ACTIVE and job.actor_id == principal.user.id and job.expires_at > now_utc()
                      and any(item.retryable for item in items))


@router.post("/imports/{identifier}/retry", status_code=202, dependencies=write)
def retry(identifier: UUID, request: Request, db: DB, principal: Current) -> JobView:
    job = job_in_scope(db, principal, identifier, lock=True)
    if job.actor_id != principal.user.id or job.batch_id is None:
        raise missing()
    batch = db.get(UploadBatch, job.batch_id, with_for_update=True)
    if batch.status in ACTIVE:
        return job_view(job, batch)
    try:
        job_grant(db, job)
    except DriveFault as error:
        raise provider_error(error) from None
    items = db.scalars(select(DriveItem).where(
        DriveItem.import_id == job.id, DriveItem.status == "failed", DriveItem.retryable.is_(True),
        DriveItem.attempts < MAX_ATTEMPTS,
    )).all()
    if not items or job.expires_at <= now_utc():
        raise AuthError(409, "drive_not_retryable", "This import cannot be retried")
    lock_capacity(db, job.org_id, sum(item.byte_size for item in items))
    for item in items:
        item.status, item.error_code, item.retryable = "queued", None, False
    batch.status, batch.updated_at, batch.error_code = "queued", now_utc(), None
    batch.rejected -= len(items)
    record(db, request, principal, "drive.retried", job.org_id, job.id)
    result = job_view(job, batch)
    db.commit()
    return result
