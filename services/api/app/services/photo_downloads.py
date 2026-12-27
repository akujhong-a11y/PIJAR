"""Authorize immutable download manifests and build expiring private ZIP files."""

from datetime import timedelta
from tempfile import TemporaryFile
from uuid import UUID
from zipfile import ZIP_STORED, ZipFile

from celery.exceptions import SoftTimeLimitExceeded
from sqlalchemy import case, or_, select, update
from sqlalchemy.orm import Session

from app.models.catalog import Event, EventInvitation, GalleryAccess
from app.models.identity import Organization
from app.models.photos import Photo, PhotoDownload
from app.security.web_session import now_utc
from app.services.catalog import active_access, participant_event_access
from app.services.photo_jobs import STORAGE_ERRORS

LIFETIME = timedelta(minutes=15)
RUN_TIMEOUT = timedelta(minutes=4)
MAX_ATTEMPTS = 3
MAX_PARTS = 12
BLOCK_SIZE = 256 * 1024
CANCELLED = "download_cancelled"


class PermissionChanged(Exception):
    pass


class AttemptStopped(Exception):
    pass


def allowed_photos(owner_id: UUID, org_id: UUID, event_id: UUID, album_id: UUID):
    return select(Photo).join(Event, Event.id == Photo.event_id).join(
        Organization, Organization.id == Event.org_id,
    ).where(
        Photo.org_id == org_id, Event.org_id == org_id, Photo.event_id == event_id,
        Photo.album_id == album_id, Photo.status == "ready", Photo.participant_visible.is_(True),
        Photo.participant_downloadable.is_(True), Organization.status == "active",
        participant_event_access(owner_id),
    ).order_by(Photo.id)


def download_grant(db: Session, owner_id: UUID, org_id: UUID, event_id: UUID) -> UUID | None:
    return db.scalar(select(GalleryAccess.invitation_id).join(
        EventInvitation, EventInvitation.id == GalleryAccess.invitation_id,
    ).where(
        GalleryAccess.org_id == org_id, GalleryAccess.event_id == event_id,
        GalleryAccess.user_id == owner_id, *active_access(now_utc()),
    ))


def authorized_manifest(db: Session, job: PhotoDownload) -> list[Photo] | None:
    if job.album_id is None or job.owner_id is None:
        return None
    if download_grant(db, job.owner_id, job.org_id, job.event_id) != job.invitation_id:
        return None
    ids = [UUID(value) for value in job.manifest]
    rows = list(db.scalars(
        allowed_photos(job.owner_id, job.org_id, job.event_id, job.album_id).where(Photo.id.in_(ids)),
    ))
    if not rows or len(rows) != len(ids):
        return None
    return rows if all(row.download_revision == job.manifest[str(row.id)] for row in rows) else None


def archive_key(environment: str, job_id: UUID, attempt: int) -> str:
    return f"{environment}/downloads/{job_id}/{attempt}.zip"


def original_filename(photo: Photo) -> str:
    return f"foto-{photo.id}.{'png' if photo.mime == 'image/png' else 'jpg'}"


def chunks(photos: list[Photo], max_count: int, max_bytes: int) -> list[list[Photo]] | None:
    result: list[list[Photo]] = []
    current: list[Photo] = []
    size = 0
    for photo in photos:
        # Reserve space for the ZIP local/central headers and generated file names.
        entry_size = photo.byte_size + 512
        if entry_size > max_bytes:
            return None
        if current and (len(current) >= max_count or size + entry_size + 128 > max_bytes):
            result.append(current)
            current, size = [], 0
        if entry_size + 128 > max_bytes:
            return None
        current.append(photo)
        size += entry_size
    if current:
        result.append(current)
    return result


def clean_expired(db: Session, storage, environment: str) -> None:
    now = now_utc()
    expired = db.scalars(select(PhotoDownload).where(
        or_(PhotoDownload.expires_at <= now, PhotoDownload.album_id.is_(None), PhotoDownload.owner_id.is_(None)),
        or_(PhotoDownload.status != "running", PhotoDownload.updated_at < now - RUN_TIMEOUT),
    ).limit(20).with_for_update(skip_locked=True)).all()
    for job in expired:
        try:
            if job.mode == "zip":
                for attempt in range(1, job.attempts + 1):
                    storage.delete(archive_key(environment, job.id, attempt))
        except STORAGE_ERRORS:
            continue
        db.delete(job)
    db.execute(update(PhotoDownload).where(
        PhotoDownload.status == "running", PhotoDownload.updated_at < now - RUN_TIMEOUT,
        PhotoDownload.error_code.is_distinct_from(CANCELLED),
    ).values(status="failed", error_code="interrupted", updated_at=now))
    db.commit()


def running_attempt(job_id: UUID, attempt: int):
    return (
        PhotoDownload.id == job_id,
        PhotoDownload.attempts == attempt,
        PhotoDownload.status == "running",
    )


def active_attempt(job_id: UUID, attempt: int):
    return (
        *running_attempt(job_id, attempt),
        PhotoDownload.expires_at > now_utc(),
        PhotoDownload.error_code.is_distinct_from(CANCELLED),
    )


def build_archive(db: Session, storage, environment: str, job_id: UUID, attempt: int) -> None:
    key = archive_key(environment, job_id, attempt)
    job = db.scalar(select(PhotoDownload).where(*active_attempt(job_id, attempt)))
    if job is None:
        raise AttemptStopped
    photos = authorized_manifest(db, job)
    if photos is None:
        raise PermissionChanged
    sources = [(photo.object_prefix + "original", original_filename(photo), photo.byte_size) for photo in photos]
    db.commit()
    with TemporaryFile() as spool:
        with ZipFile(spool, mode="w", compression=ZIP_STORED) as archive:
            for index, (source_key, filename, expected_size) in enumerate(sources, 1):
                with storage.open(source_key) as source, archive.open(filename, "w") as target:
                    remaining = expected_size
                    while block := source.read(min(remaining + 1, BLOCK_SIZE)):
                        remaining -= len(block)
                        if remaining < 0:
                            raise OSError("Unexpected original size")
                        target.write(block)
                    if remaining:
                        raise OSError("Incomplete original")
                advanced = db.scalar(update(PhotoDownload).where(*active_attempt(job_id, attempt)).values(
                    progress=index, updated_at=now_utc(),
                ).returning(PhotoDownload.id))
                if advanced is None:
                    raise AttemptStopped
                db.commit()
        byte_size = spool.tell()
        spool.seek(0)
        if db.scalar(select(PhotoDownload.id).where(*active_attempt(job_id, attempt))) is None:
            raise AttemptStopped
        db.commit()
        storage.put_archive(key, spool)
    job = db.scalar(select(PhotoDownload).where(*active_attempt(job_id, attempt)).with_for_update())
    if job is None:
        raise AttemptStopped
    if authorized_manifest(db, job) is None:
        raise PermissionChanged
    job.byte_size = byte_size
    job.status = "ready"
    job.expires_at = now_utc() + LIFETIME
    job.updated_at = now_utc()
    db.commit()


def run_downloads(engine, storage, environment: str) -> None:
    with Session(engine) as db:
        clean_expired(db, storage, environment)
        job = db.scalar(select(PhotoDownload).where(
            PhotoDownload.mode == "zip", PhotoDownload.status == "queued",
            PhotoDownload.expires_at > now_utc(),
        ).order_by(PhotoDownload.created_at, PhotoDownload.id).limit(1).with_for_update(skip_locked=True))
        if job is None:
            return
        job.status = "running"
        job.attempts += 1
        job.updated_at = now_utc()
        job_id, attempt = job.id, job.attempts
        db.commit()
        try:
            build_archive(db, storage, environment, job_id, attempt)
        except (AttemptStopped, PermissionChanged, SoftTimeLimitExceeded, *STORAGE_ERRORS) as exc:
            db.rollback()
            failure = "permission_changed" if isinstance(exc, PermissionChanged) else "archive_failed"
            db.execute(update(PhotoDownload).where(*running_attempt(job_id, attempt)).values(
                status="failed",
                error_code=case((PhotoDownload.error_code == CANCELLED, CANCELLED), else_=failure),
                updated_at=now_utc(),
            ))
            db.commit()
            try:
                storage.delete(archive_key(environment, job_id, attempt))
            except STORAGE_ERRORS:
                # Keep the job until the expiry sweep can recover the private artifact.
                pass
