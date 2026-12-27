from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.identity import Base, CreatedAt


class Consent(Base):
    __tablename__ = "consent_records"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    photo_id: Mapped[UUID]
    subject_id: Mapped[UUID]
    reviewed_by: Mapped[UUID | None]
    x: Mapped[int | None]
    y: Mapped[int | None]
    w: Mapped[int | None]
    h: Mapped[int | None]
    policy_version: Mapped[str] = mapped_column(String(40))
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class IndexingJob(CreatedAt, Base):
    __tablename__ = "indexing_jobs"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    photo_id: Mapped[UUID]
    consent_id: Mapped[UUID]
    model_id: Mapped[str] = mapped_column(String(80))
    model_version: Mapped[str] = mapped_column(String(80))
    model_fingerprint: Mapped[str] = mapped_column(String(64))
    dimension: Mapped[int]
    state: Mapped[str] = mapped_column(String(12))
    attempts: Mapped[int] = mapped_column(server_default="0")
    lease_id: Mapped[UUID | None]
    lease_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    retryable: Mapped[bool] = mapped_column(server_default="false")
    failure: Mapped[str | None] = mapped_column(String(32))


class IndexedFace(CreatedAt, Base):
    __tablename__ = "photo_faces"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    photo_id: Mapped[UUID]
    consent_id: Mapped[UUID]
    job_id: Mapped[UUID]
    model_id: Mapped[str] = mapped_column(String(80))
    model_version: Mapped[str] = mapped_column(String(80))
    dimension: Mapped[int]
