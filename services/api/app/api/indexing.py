from datetime import datetime
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import func, select

from app.api.auth import rate_limit
from app.api.catalog import write
from app.api.photos import photo_in_scope
from app.indexing.consent import CONSENT_LIFETIME, MAX_PHOTO_CONSENTS, POLICY_VERSION, eligible, retire
from app.indexing.registry import Binding
from app.indexing.worker import MAX_ATTEMPTS, supports
from app.models.indexing import Consent, IndexingJob
from app.security.auth_errors import AuthError
from app.security.permissions import Current, DB
from app.security.web_session import now_utc
from app.services.auth_audit import audit
from app.services.catalog import get_event, missing

router = APIRouter(prefix="/api/v1/indexing", tags=["indexing"])


class ConsentInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    policy_version: str
    confirmed_own_face: bool = Field(strict=True)
    x: int = Field(ge=0, le=10_000, strict=True)
    y: int = Field(ge=0, le=10_000, strict=True)
    w: int = Field(gt=0, le=10_000, strict=True)
    h: int = Field(gt=0, le=10_000, strict=True)

    @model_validator(mode="after")
    def bounds(self):
        if self.x + self.w > 10_000 or self.y + self.h > 10_000:
            raise ValueError("invalid consent region")
        return self


class ConsentView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    subject_id: UUID
    reviewed_by: UUID | None
    granted_at: datetime
    expires_at: datetime
    revoked_at: datetime | None
    x: int
    y: int
    w: int
    h: int


class JobView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    model_id: str
    model_version: str
    state: str
    attempts: int
    retryable: bool
    failure: str | None
    created_at: datetime


class IndexingStatus(BaseModel):
    available: bool
    eligible_consents: int
    policy_version: str
    jobs: list[JobView]


def require_model(request: Request) -> Binding:
    binding = request.app.state.indexing_binding
    if binding is None:
        raise AuthError(503, "indexing_unavailable", "No approved indexing model is active")
    return binding


def consent_error():
    return AuthError(409, "consent_unavailable", "No active eligible consent")


def linked_consent(db, principal, consent_id, *, reviewer=False):
    entry = db.get(Consent, consent_id)
    if entry is None:
        raise missing()
    if reviewer or entry.subject_id != principal.user.id:
        get_event(db, principal, entry.event_id, "managed", lock=True)
    entry = db.get(Consent, consent_id, populate_existing=True, with_for_update=True)
    if entry is None:
        raise missing()
    return entry


def intersects(a, b):
    return a.x < b.x + b.w and b.x < a.x + a.w and a.y < b.y + b.h and b.y < a.y + a.h


@router.get("/photos/{photo_id}")
def status(photo_id: UUID, request: Request, db: DB, principal: Current) -> IndexingStatus:
    photo = photo_in_scope(db, principal, photo_id, "managed")
    now = now_utc()
    available = request.app.state.indexing_binding is not None
    count = db.scalar(select(func.count()).select_from(Consent).where(
        Consent.photo_id == photo.id, Consent.reviewed_by.is_not(None), eligible(Consent, now),
    ))
    jobs = db.scalars(select(IndexingJob).where(IndexingJob.photo_id == photo.id)
                      .order_by(IndexingJob.created_at.desc(), IndexingJob.id).limit(25)).all()
    return IndexingStatus(available=available, eligible_consents=count,
                          policy_version=POLICY_VERSION, jobs=[JobView.model_validate(job) for job in jobs])


@router.get("/photos/{photo_id}/consents")
def list_consents(photo_id: UUID, db: DB, principal: Current, managed: bool = False) -> list[ConsentView]:
    photo = photo_in_scope(db, principal, photo_id, "managed" if managed else "participant")
    query = select(Consent).where(Consent.photo_id == photo.id, eligible(Consent, now_utc()))
    if not managed:
        query = query.where(Consent.subject_id == principal.user.id)
    return [ConsentView.model_validate(item) for item in db.scalars(query.order_by(Consent.granted_at)
                                                                    .limit(MAX_PHOTO_CONSENTS))]


@router.post("/photos/{photo_id}/consents", status_code=201, dependencies=write)
def give_consent(photo_id: UUID, body: ConsentInput, request: Request, db: DB, principal: Current) -> ConsentView:
    photo = photo_in_scope(db, principal, photo_id, "participant")
    require_model(request)
    rate_limit(request, "indexing_consent")
    if body.policy_version != POLICY_VERSION or not body.confirmed_own_face:
        raise AuthError(422, "invalid_consent", "Explicit face indexing consent is required")
    get_event(db, principal, photo.event_id, "participant", lock=True)
    photo = photo_in_scope(db, principal, photo_id, "participant")
    now = now_utc()
    own = db.scalar(select(Consent).where(
        Consent.photo_id == photo.id, Consent.subject_id == principal.user.id, Consent.revoked_at.is_(None),
    ).with_for_update())
    region = (body.x, body.y, body.w, body.h)
    if own is not None:
        if own.expires_at <= now:
            retire(db, own, now)
            db.flush()
        elif (own.x, own.y, own.w, own.h) == region:
            return ConsentView.model_validate(own)
        else:
            raise AuthError(409, "revoke_existing_consent", "Revoke the previous region before submitting another")
    total = db.scalar(select(func.count()).select_from(Consent).where(
        Consent.photo_id == photo.id, Consent.revoked_at.is_(None),
    ))
    if total >= MAX_PHOTO_CONSENTS:
        raise AuthError(409, "consent_capacity", "Consent limit reached for this photo")
    consent = Consent(
        id=uuid4(), org_id=photo.org_id, event_id=photo.event_id, photo_id=photo.id,
        subject_id=principal.user.id, x=body.x, y=body.y, w=body.w, h=body.h,
        policy_version=POLICY_VERSION, granted_at=now, expires_at=now + CONSENT_LIFETIME,
    )
    db.add(consent)
    audit(db, "indexing.consent_given", "success", actor_id=principal.user.id, org_id=photo.org_id)
    result = ConsentView.model_validate(consent)
    db.commit()
    return result


@router.post("/consents/{consent_id}/approve", dependencies=write)
def approve(consent_id: UUID, request: Request, db: DB, principal: Current) -> ConsentView:
    entry = linked_consent(db, principal, consent_id, reviewer=True)
    require_model(request)
    if entry.subject_id == principal.user.id:
        raise AuthError(403, "independent_review_required", "Another organizer must review this region")
    now = now_utc()
    if not db.scalar(select(Consent.id).where(Consent.id == entry.id, eligible(Consent, now))):
        raise consent_error()
    if entry.reviewed_by is None:
        reviewed = db.scalars(select(Consent).where(
            Consent.photo_id == entry.photo_id, Consent.reviewed_by.is_not(None), eligible(Consent, now),
        ))
        if any(intersects(entry, other) for other in reviewed):
            raise AuthError(409, "overlapping_consent", "Reviewed face regions cannot overlap")
        entry.reviewed_by = principal.user.id
        audit(db, "indexing.consent_reviewed", "success", actor_id=principal.user.id, org_id=entry.org_id)
    result = ConsentView.model_validate(entry)
    db.commit()
    return result


@router.delete("/consents/{consent_id}", status_code=204, dependencies=write)
def revoke(consent_id: UUID, db: DB, principal: Current) -> None:
    entry = linked_consent(db, principal, consent_id)
    if entry.revoked_at is None:
        retire(db, entry, now_utc())
        audit(db, "indexing.consent_revoked", "success", actor_id=principal.user.id, org_id=entry.org_id)
    db.commit()


@router.post("/photos/{photo_id}/jobs", status_code=202, dependencies=write)
def enqueue(photo_id: UUID, request: Request, db: DB, principal: Current) -> list[JobView]:
    photo = photo_in_scope(db, principal, photo_id, "managed")
    model = require_model(request).release
    rate_limit(request, "indexing_enqueue")
    get_event(db, principal, photo.event_id, "managed", lock=True)
    now = now_utc()
    consents = db.scalars(select(Consent).where(
        Consent.photo_id == photo_id, Consent.reviewed_by.is_not(None), eligible(Consent, now),
    ).order_by(Consent.id).with_for_update()).all()
    if not consents:
        raise consent_error()
    existing = {job.consent_id: job for job in db.scalars(select(IndexingJob).where(
        IndexingJob.consent_id.in_([entry.id for entry in consents]),
        IndexingJob.model_id == model.id, IndexingJob.model_version == model.version,
    ))}
    output = []
    for entry in consents:
        job = existing.get(entry.id)
        if job is not None and job.model_fingerprint != model.fingerprint:
            raise AuthError(409, "model_version_conflict", "Register a new model version for changed artifacts")
        if job is None:
            job = IndexingJob(id=uuid4(), org_id=entry.org_id, event_id=entry.event_id, photo_id=entry.photo_id,
                              consent_id=entry.id, model_id=model.id, model_version=model.version,
                              model_fingerprint=model.fingerprint, dimension=model.dimension, state="queued")
            db.add(job)
            audit(db, "indexing.queued", "success", actor_id=principal.user.id, org_id=entry.org_id)
        output.append(job)
    db.flush()
    result = [JobView.model_validate(job) for job in output]
    db.commit()
    return result


@router.post("/jobs/{job_id}/retry", status_code=202, dependencies=write)
def retry(job_id: UUID, request: Request, db: DB, principal: Current) -> JobView:
    job = db.get(IndexingJob, job_id)
    if job is None:
        raise missing()
    consent = linked_consent(db, principal, job.consent_id, reviewer=True)
    job = db.get(IndexingJob, job_id, populate_existing=True, with_for_update=True)
    if job is None:
        raise missing()
    binding = require_model(request)
    if not supports(binding, job):
        raise AuthError(409, "model_version_unavailable", "This job requires its original model version")
    if job.state in ("queued", "running"):
        return JobView.model_validate(job)
    if job.attempts >= MAX_ATTEMPTS or not (job.retryable or job.state == "blocked"):
        raise AuthError(409, "indexing_not_retryable", "Indexing job cannot be retried")
    if not db.scalar(select(Consent.id).where(Consent.id == consent.id, eligible(Consent, now_utc()))):
        raise consent_error()
    job.state, job.failure, job.retryable = "queued", None, False
    audit(db, "indexing.retry", "success", actor_id=principal.user.id, org_id=consent.org_id)
    result = JobView.model_validate(job)
    db.commit()
    return result
