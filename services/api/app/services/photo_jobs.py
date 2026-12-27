from contextlib import contextmanager
from datetime import timedelta
from hashlib import sha256
from tempfile import SpooledTemporaryFile
from uuid import uuid4

from botocore.exceptions import BotoCoreError, ClientError
from sqlalchemy import delete, or_, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.photos import ObjectCleanup, Photo, UploadBatch
from app.security.auth_errors import AuthError
from app.security.web_session import now_utc
from app.services.image_input import (
    MAX_ARCHIVE_BYTES, MAX_IMAGE_BYTES, MIB, InputRejected, checked_members,
    read_member, thumbnail, validated_archive,
)

ACTIVE = ("receiving", "queued", "running")
MAX_ATTEMPTS = 3
ABANDONED_AFTER = timedelta(minutes=3)
RETRY_WINDOW = timedelta(hours=6)
STORAGE_ERRORS = (BotoCoreError, ClientError, OSError)
WORK_LOCK = 40104
UPLOAD_LOCK = 40204


def enqueue_cleanup(db: Session, prefix: str) -> None:
    db.execute(insert(ObjectCleanup).values(prefix=prefix).on_conflict_do_nothing())


def assert_no_active_upload(db: Session, event_id, album_id=None) -> None:
    query = select(UploadBatch.id).where(UploadBatch.event_id == event_id, UploadBatch.status.in_(ACTIVE))
    if album_id is not None:
        query = query.where(UploadBatch.album_id == album_id)
    if db.scalar(query.limit(1)) is not None:
        raise AuthError(409, "uploads_active", "Wait for active uploads to finish")


def abandon(db: Session, batch: UploadBatch, code: str) -> None:
    batch.status = "partial" if batch.ready else "failed"
    batch.error_code = code
    batch.updated_at = now_utc()
    batch.retry_until = None
    db.execute(delete(Photo).where(Photo.batch_id == batch.id, Photo.status == "processing"))
    enqueue_cleanup(db, batch.stage_prefix)


def retryable(batch: UploadBatch) -> bool:
    return batch.status in {"failed", "partial"} and batch.retry_until is not None and batch.retry_until > now_utc()


def claim(db: Session) -> UploadBatch | None:
    now = now_utc()
    abandoned = now - ABANDONED_AFTER
    candidates = select(UploadBatch).where(UploadBatch.source != "drive", or_(
        UploadBatch.status == "queued",
        (UploadBatch.status.in_(("running", "receiving"))) & (UploadBatch.updated_at < abandoned),
        UploadBatch.retry_until <= now,
    )).order_by(UploadBatch.updated_at).limit(1).with_for_update(skip_locked=True)
    batch = db.scalar(candidates)
    if batch is None:
        db.rollback()
        return None
    if batch.retry_until is not None and batch.retry_until <= now:
        abandon(db, batch, "retry_expired")
    elif batch.status == "receiving":
        abandon(db, batch, "staging_failed")
    elif batch.attempts >= MAX_ATTEMPTS:
        abandon(db, batch, "processing_failed")
    else:
        batch.status = "running"
        batch.attempts += 1
        batch.total = batch.ready = batch.duplicates = batch.rejected = 0
        batch.error_code = None
        batch.retry_until = None
        batch.updated_at = now
        db.commit()
        return batch
    db.commit()
    return None


@contextmanager
def staged_archive(storage, batch):
    with SpooledTemporaryFile(max_size=MIB) as file, storage.open(batch.stage_prefix + "0") as body:
        copied = 0
        for chunk in iter(lambda: body.read(MIB), b""):
            copied += len(chunk)
            if copied > MAX_ARCHIVE_BYTES:
                raise InputRejected("unsafe_archive")
            file.write(chunk)
        with validated_archive(file) as archive:
            yield archive


def store_photo(db: Session, storage, batch: UploadBatch, ordinal: int, data: bytes, mime: str) -> str:
    digest = sha256(data).hexdigest()
    photo = db.scalar(select(Photo).where(Photo.event_id == batch.event_id, Photo.sha256 == digest))
    if photo is not None:
        if photo.batch_id != batch.id:
            if photo.status == "processing":
                # A reserved hash must finish or be reconciled before a later batch can report success.
                raise PendingPhoto()
            return "duplicates"
        if photo.ordinal != ordinal:
            return "duplicates"
        if photo.status == "ready":
            return "ready"
    width, height, preview = thumbnail(data, mime)
    if photo is None:
        photo_id = uuid4()
        prefix = f"{batch.stage_prefix.split('/stage/', 1)[0]}/photo/{photo_id}/"
        photo = Photo(
            id=photo_id, org_id=batch.org_id, event_id=batch.event_id, album_id=batch.album_id,
            batch_id=batch.id, ordinal=ordinal, sha256=digest, width=width, height=height,
            byte_size=len(data), mime=mime, object_prefix=prefix,
            participant_visible=batch.participant_visible, status="processing",
        )
        db.add(photo)
        db.commit()
    storage.put(photo.object_prefix + "original", data, mime)
    storage.put(photo.object_prefix + "thumbnail", preview, "image/jpeg")
    photo.status = "ready"
    return "ready"


class PendingPhoto(Exception):
    pass


def process_items(db: Session, storage, batch: UploadBatch, total: int, items) -> None:
    batch.total = total
    db.commit()
    for ordinal, (data, mime) in enumerate(items, 1):
        try:
            counter = store_photo(db, storage, batch, ordinal, data, mime)
        except InputRejected:
            counter = "rejected"
        setattr(batch, counter, getattr(batch, counter) + 1)
        batch.updated_at = now_utc()
        db.commit()


def direct_items(storage, batch):
    for index, mime in enumerate(batch.file_types):
        with storage.open(batch.stage_prefix + str(index)) as body:
            yield body.read(MAX_IMAGE_BYTES + 1), mime


def finish(db: Session, batch: UploadBatch) -> None:
    if batch.rejected:
        batch.status = "partial" if batch.ready or batch.duplicates else "failed"
        batch.error_code = "invalid_image"
    else:
        batch.status = "succeeded"
    batch.updated_at = now_utc()
    enqueue_cleanup(db, batch.stage_prefix)


def process_batch(db: Session, storage, batch: UploadBatch) -> None:
    try:
        if batch.source == "zip":
            with staged_archive(storage, batch) as archive:
                members = checked_members(archive)
                process_items(db, storage, batch, len(members), (
                    (read_member(archive, member), mime) for member, mime in members
                ))
        else:
            process_items(db, storage, batch, len(batch.file_types), direct_items(storage, batch))
        finish(db, batch)
    except InputRejected as exc:
        db.rollback()
        abandon(db, batch, exc.code)
    except (*STORAGE_ERRORS, PendingPhoto):
        db.rollback()
        if batch.attempts < MAX_ATTEMPTS:
            batch.status = "partial" if batch.ready else "failed"
            batch.error_code = "processing_unavailable"
            batch.retry_until = now_utc() + RETRY_WINDOW
            batch.updated_at = now_utc()
        else:
            abandon(db, batch, "processing_failed")
    db.commit()


def clean_objects(db: Session, storage) -> None:
    due = db.scalars(select(ObjectCleanup).where(ObjectCleanup.next_at <= now_utc())
                     .order_by(ObjectCleanup.next_at).limit(10)).all()
    for item in due:
        try:
            storage.delete_prefix(item.prefix)
        except STORAGE_ERRORS:
            item.next_at = now_utc() + timedelta(minutes=1)
        else:
            db.delete(item)
        db.commit()


@contextmanager
def photo_work_session(engine):
    # One lease per database, held across per-item progress commits.
    with engine.connect() as connection:
        if not connection.scalar(text("SELECT pg_try_advisory_lock(:key)"), {"key": WORK_LOCK}):
            yield None
            return
        connection.commit()
        try:
            with Session(connection) as db:
                yield db
        finally:
            connection.rollback()
            connection.execute(text("SELECT pg_advisory_unlock(:key)"), {"key": WORK_LOCK})
            connection.commit()


def run_ingestion(engine, storage) -> None:
    with photo_work_session(engine) as db:
        if db is not None:
            clean_objects(db, storage)
            batch = claim(db)
            if batch is not None:
                process_batch(db, storage, batch)
