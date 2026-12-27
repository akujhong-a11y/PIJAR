from dataclasses import dataclass
from datetime import timedelta
from hashlib import sha256
from io import BytesIO
import json
from math import hypot, isfinite
from uuid import UUID, uuid4

from botocore.exceptions import BotoCoreError, ClientError
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import and_, or_, select, text
from sqlalchemy.orm import Session

from app.indexing.consent import eligible, retire, retire_ineligible
from app.indexing.registry import Binding
from app.models.indexing import Consent, IndexedFace, IndexingJob
from app.models.photos import Photo
from app.security.web_session import now_utc
from app.services.auth_audit import audit
from app.services.image_input import MAX_IMAGE_BYTES, MAX_PIXELS, image_type

MAX_ATTEMPTS = 3
LEASE = timedelta(minutes=3)


@dataclass(frozen=True)
class Claim:
    job_id: UUID
    consent_id: UUID
    lease_id: UUID


@dataclass(frozen=True)
class Input:
    object_prefix: str
    sha256: str
    mime: str
    region: tuple[int, int, int, int]


@dataclass(frozen=True)
class Result:
    state: str
    failure: str | None = None
    vector: list[float] | None = None
    retryable: bool = False


def supports(binding: Binding | None, job: IndexingJob) -> bool:
    if binding is None:
        return False
    model = binding.release
    return (job.model_id, job.model_version, job.model_fingerprint, job.dimension) == (
        model.id, model.version, model.fingerprint, model.dimension,
    )


def close_job(db: Session, job: IndexingJob, result: Result) -> None:
    job.state = result.state
    job.failure = result.failure
    job.retryable = result.retryable and job.attempts < MAX_ATTEMPTS
    job.lease_id = job.lease_until = None
    audit(db, "indexing.finished", "success" if result.state == "succeeded" else "failure",
          org_id=job.org_id, reason=result.failure or "indexed")


def claim(db: Session, binding: Binding | None) -> Claim | None:
    now = now_utc()
    job = db.scalar(select(IndexingJob).where(or_(
        IndexingJob.state == "queued",
        and_(IndexingJob.state == "running", IndexingJob.lease_until <= now),
    )).order_by(IndexingJob.created_at, IndexingJob.id).limit(1).with_for_update(skip_locked=True))
    if job is None:
        return None
    if not supports(binding, job):
        close_job(db, job, Result("blocked", "model_unavailable"))
        return None
    if job.attempts >= MAX_ATTEMPTS:
        close_job(db, job, Result("failed", "attempts_exhausted"))
        return None
    lease_id = uuid4()
    job.lease_id, job.lease_until = lease_id, now + LEASE
    job.state = "running"
    job.attempts += 1
    job.failure = None
    job.retryable = False
    return Claim(job.id, job.consent_id, lease_id)


def find_input(db: Session, work: Claim) -> Input | None:
    row = db.execute(select(Consent, Photo).join(Photo, Photo.id == Consent.photo_id).join(
        IndexingJob, IndexingJob.consent_id == Consent.id,
    ).where(
        IndexingJob.id == work.job_id, IndexingJob.lease_id == work.lease_id,
        Consent.id == work.consent_id, Consent.reviewed_by.is_not(None), eligible(Consent, now_utc()),
    )).one_or_none()
    if row is None:
        return None
    consent, photo = row
    x, y, width, height = consent.x, consent.y, consent.w, consent.h
    if x is None or y is None or width is None or height is None:
        return None
    return Input(photo.object_prefix, photo.sha256, photo.mime, (x, y, width, height))


def verified_photo(content: bytes, details: Input):
    if (len(content) > MAX_IMAGE_BYTES or image_type(content[:8]) != details.mime
            or sha256(content).hexdigest() != details.sha256):
        raise ValueError("invalid_photo")
    format_name = "JPEG" if details.mime == "image/jpeg" else "PNG"
    return Image.open(BytesIO(content), formats=[format_name])


def approved_crop(content: bytes, details: Input) -> Image.Image:
    with verified_photo(content, details) as encoded:
        if encoded.width * encoded.height > MAX_PIXELS or getattr(encoded, "n_frames", 1) != 1:
            raise ValueError("invalid_photo")
        encoded.verify()
    with Image.open(BytesIO(content)) as encoded, ImageOps.exif_transpose(encoded) as image:
        x, y, w, h = details.region
        region = (x * image.width // 10_000, y * image.height // 10_000,
                  (x + w) * image.width // 10_000, (y + h) * image.height // 10_000)
        if region[2] <= region[0] or region[3] <= region[1]:
            raise ValueError("invalid_crop")
        with image.crop(region) as cropped:
            rgb = cropped.convert("RGB")
            rgb.info.clear()
            return rgb


def evaluate(storage, details: Input, binding: Binding) -> Result:
    try:
        with storage.open(details.object_prefix + "original") as stream:
            content = stream.read(MAX_IMAGE_BYTES + 1)
    except (BotoCoreError, ClientError, OSError):
        return Result("failed", "storage_unavailable", retryable=True)
    try:
        crop = approved_crop(content, details)
    except (UnidentifiedImageError, Image.DecompressionBombError, ValueError, OSError, SyntaxError, OverflowError):
        return Result("failed", "invalid_photo")
    with crop:
        try:
            matches = binding.detector.detect(crop)
            if len(matches) != 1:
                return Result("skipped", "no_face" if not matches else "ambiguous_crop")
            detection = matches[0]
            left, top, right, bottom = detection.box
            if not (0 <= left < right <= crop.width and 0 <= top < bottom <= crop.height):
                return Result("skipped", "invalid_detection")
            values = binding.embedder.embed(crop, detection)
            if len(values) != binding.release.dimension:
                return Result("failed", "invalid_embedding")
            vector = [float(value) for value in values]
            norm = hypot(*vector)
            if not isfinite(norm) or norm == 0:
                return Result("failed", "invalid_embedding")
            return Result("succeeded", vector=[value / norm for value in vector])
        except Exception:
            return Result("failed", "provider_failed", retryable=True)


def finish(db: Session, work: Claim, result: Result) -> None:
    consent = db.get(Consent, work.consent_id, with_for_update=True)
    if consent is None:
        return
    job = db.get(IndexingJob, work.job_id, with_for_update=True)
    now = now_utc()
    if job is None or job.lease_id != work.lease_id or job.lease_until <= now:
        return
    still_allowed = db.scalar(select(Consent.id).where(
        Consent.id == consent.id, Consent.reviewed_by.is_not(None), eligible(Consent, now),
    ))
    if still_allowed is None:
        retire(db, consent, now)
        audit(db, "indexing.cancelled", "denied", org_id=consent.org_id, reason="consent_unavailable")
        return
    if result.vector is not None:
        face_id = uuid4()
        db.add(IndexedFace(
            id=face_id, org_id=job.org_id, event_id=job.event_id, photo_id=job.photo_id,
            consent_id=job.consent_id, job_id=job.id, model_id=job.model_id,
            model_version=job.model_version, dimension=job.dimension,
        ))
        db.flush()
        db.execute(text("""INSERT INTO face_embeddings
            (face_id, org_id, event_id, model_id, model_version, dimension, embedding)
            VALUES (:face, :org, :event, :model, :version, :dimension, CAST(:embedding AS vector))"""), {
            "face": face_id, "org": job.org_id, "event": job.event_id, "model": job.model_id,
            "version": job.model_version, "dimension": job.dimension,
            "embedding": json.dumps(result.vector, allow_nan=False),
        })
    close_job(db, job, result)


def run_indexing(engine, storage, binding: Binding | None = None) -> None:
    with Session(engine) as db, db.begin():
        for consent in retire_ineligible(db):
            audit(db, "indexing.consent_expired", "success", org_id=consent.org_id, reason="consent_unavailable")
    with Session(engine) as db, db.begin():
        work = claim(db, binding)
    if work is None or binding is None:
        return
    with Session(engine) as db:
        details = find_input(db, work)
    result = evaluate(storage, details, binding) if details is not None else Result("cancelled", "consent_unavailable")
    with Session(engine) as db, db.begin():
        finish(db, work, result)
