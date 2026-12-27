"""Admit and drain Drive photos through the Phase 04 processing lock and storage."""

from datetime import timedelta

from sqlalchemy import delete, func, or_, select

from app.models.drive import DriveGrant, DriveImport, DriveItem
from app.models.identity import Organization, OrganizationMember, RolePermission, User
from app.models.photos import Photo, UploadBatch
from app.security.web_session import now_utc
from app.services.auth_audit import audit
from app.services.drive_google import DriveFault, Reference
from app.services.image_input import InputRejected
from app.services.photo_jobs import MAX_ATTEMPTS, PendingPhoto, STORAGE_ERRORS, photo_work_session, store_photo

JOB_LIFETIME = timedelta(hours=6)
PREVIEW_LIFETIME = timedelta(minutes=20)


def grant_for(db, org_id, actor_id, *, lock=False):
    query = select(DriveGrant).where(DriveGrant.org_id == org_id, DriveGrant.user_id == actor_id)
    return db.scalar(query.with_for_update(read=True) if lock else query)


def job_grant(db, job, *, lock=False):
    membership = select(OrganizationMember).join(User, User.id == OrganizationMember.user_id).join(
        Organization, Organization.id == OrganizationMember.org_id,
    ).where(
        OrganizationMember.org_id == job.org_id, OrganizationMember.user_id == job.actor_id,
        OrganizationMember.role_code == "ADMIN", OrganizationMember.status == "active",
        User.status == "active", Organization.status == "active",
        select(RolePermission.role_code).where(
            RolePermission.role_code == OrganizationMember.role_code,
            RolePermission.permission_code == "event:manage",
        ).exists(),
    )
    if lock:
        membership = membership.with_for_update(read=True, of=(OrganizationMember, User))
    if db.scalar(membership) is None:
        raise DriveFault("drive_destination_denied", 403)
    if job.grant_generation is None:
        return None
    grant = grant_for(db, job.org_id, job.actor_id, lock=lock)
    if grant is None or grant.generation != job.grant_generation:
        raise DriveFault("drive_reconnect", 401)
    return grant


def discard_unfinished(db, batch, item):
    db.execute(delete(Photo).where(Photo.batch_id == batch.id, Photo.ordinal == item.ordinal, Photo.status == "processing"))


def finish_item(db, job, batch, item, fault=None, outcome=None):
    now = now_utc()
    if fault is None:
        item.status = "ready" if outcome == "ready" else "duplicate"
        item.retryable, item.retry_at, item.error_code = False, None, None
    elif fault.code == "drive_rate_limit" and item.attempts < MAX_ATTEMPTS and now < job.expires_at:
        delay = max(fault.delay, 2 ** item.attempts * 5)
        item.status, item.error_code = "queued", fault.code
        item.retry_at = min(now + timedelta(seconds=delay), job.expires_at)
    else:
        discard_unfinished(db, batch, item)
        item.status, item.retry_at, item.error_code = "failed", None, fault.code
        item.retryable = fault.retryable and item.attempts < MAX_ATTEMPTS and now < job.expires_at
    db.flush()
    counts = dict(db.execute(select(DriveItem.status, func.count()).where(
        DriveItem.import_id == job.id, DriveItem.status != "preview",
    ).group_by(DriveItem.status)).all())
    batch.ready, batch.duplicates, batch.rejected = (counts.get(state, 0) for state in ("ready", "duplicate", "failed"))
    if not counts.get("queued"):
        batch.status = ("partial" if batch.ready or batch.duplicates else "failed") if batch.rejected else "succeeded"
        batch.error_code = "drive_items_failed" if batch.rejected else None
        audit(db, "drive.finished", "failure" if batch.rejected else "success",
              actor_id=job.actor_id, org_id=job.org_id, reason=batch.error_code)
    batch.updated_at = now
    db.commit()


def next_item(db, now):
    return db.execute(select(DriveImport, DriveItem, UploadBatch).join(
        DriveItem, DriveItem.import_id == DriveImport.id,
    ).join(UploadBatch, UploadBatch.id == DriveImport.batch_id).where(
        UploadBatch.status.in_(("queued", "running")), DriveItem.status == "queued",
        or_(DriveItem.retry_at.is_(None), DriveItem.retry_at <= now, DriveImport.expires_at <= now),
    ).order_by(DriveImport.created_at, DriveImport.id, DriveItem.ordinal).limit(1)).one_or_none()


def process_file(db, storage, provider, job, item, batch):
    fault, outcome = None, None
    try:
        now = now_utc()
        if now >= job.expires_at or item.attempts >= MAX_ATTEMPTS:
            raise DriveFault("drive_retry_expired", 409)
        grant = job_grant(db, job)
        ref = Reference(item.source_id, provider.decrypt(item.resource_key) if item.resource_key else None)
        batch.status, batch.updated_at = "running", now
        item.attempts += 1
        batch.attempts = max(batch.attempts, item.attempts)
        item.retry_at = None
        ciphertext = grant.refresh_ciphertext if grant is not None else None
        db.commit()
        access = provider.access(ciphertext).access if ciphertext else None
        data = provider.download(ref, access, mime=item.mime, size=item.byte_size, version=item.source_version)
        job_grant(db, job, lock=True)
        outcome = store_photo(db, storage, batch, item.ordinal, data, item.mime)
        job_grant(db, job, lock=True)
    except DriveFault as error:
        fault = error
        db.rollback()
    except InputRejected:
        fault = DriveFault("invalid_image", 415)
        db.rollback()
    except (*STORAGE_ERRORS, PendingPhoto):
        fault = DriveFault("drive_storage_unavailable", 503, retryable=True)
        db.rollback()
    finish_item(db, job, batch, item, fault, outcome)


def run_drive_import(engine, storage, provider):
    with photo_work_session(engine) as db:
        if db is None:
            return
        now = now_utc()
        expired = select(DriveImport.id).where(DriveImport.batch_id.is_(None), DriveImport.expires_at <= now).limit(20)
        db.execute(delete(DriveImport).where(DriveImport.id.in_(expired)))
        db.commit()
        work = next_item(db, now)
        if work is not None:
            process_file(db, storage, provider, *work)
