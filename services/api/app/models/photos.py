from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, String, false, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.identity import Base, CreatedAt


class UploadBatch(CreatedAt, Base):
    __tablename__ = "upload_batches"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    album_id: Mapped[UUID]
    uploader_id: Mapped[UUID]
    client_key: Mapped[UUID]
    fingerprint: Mapped[str] = mapped_column(String(64))
    source: Mapped[str] = mapped_column(String(8))
    stage_prefix: Mapped[str] = mapped_column(String(200))
    file_types: Mapped[list[str]] = mapped_column(JSONB)
    byte_size: Mapped[int] = mapped_column(BigInteger)
    participant_visible: Mapped[bool] = mapped_column(Boolean)
    status: Mapped[str] = mapped_column(String(12))
    attempts: Mapped[int] = mapped_column(server_default="0")
    total: Mapped[int] = mapped_column(server_default="0")
    ready: Mapped[int] = mapped_column(server_default="0")
    duplicates: Mapped[int] = mapped_column(server_default="0")
    rejected: Mapped[int] = mapped_column(server_default="0")
    error_code: Mapped[str | None] = mapped_column(String(32))
    retry_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Photo(CreatedAt, Base):
    __tablename__ = "photos"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    album_id: Mapped[UUID]
    batch_id: Mapped[UUID]
    ordinal: Mapped[int]
    sha256: Mapped[str] = mapped_column(String(64))
    width: Mapped[int]
    height: Mapped[int]
    byte_size: Mapped[int] = mapped_column(BigInteger)
    mime: Mapped[str] = mapped_column(String(16))
    object_prefix: Mapped[str] = mapped_column(String(220))
    participant_visible: Mapped[bool] = mapped_column(Boolean)
    participant_downloadable: Mapped[bool] = mapped_column(Boolean, server_default=false())
    download_revision: Mapped[int] = mapped_column(server_default="0")
    status: Mapped[str] = mapped_column(String(12))


class PhotoDownload(CreatedAt, Base):
    __tablename__ = "photo_downloads"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    owner_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    album_id: Mapped[UUID | None] = mapped_column(ForeignKey("albums.id", ondelete="SET NULL"))
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    invitation_id: Mapped[UUID]
    manifest: Mapped[dict[str, int]] = mapped_column(JSONB)
    mode: Mapped[str] = mapped_column(String(8))
    status: Mapped[str] = mapped_column(String(12))
    byte_size: Mapped[int] = mapped_column(BigInteger)
    progress: Mapped[int] = mapped_column(server_default="0")
    attempts: Mapped[int] = mapped_column(server_default="0")
    error_code: Mapped[str | None] = mapped_column(String(32))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class ObjectCleanup(Base):
    __tablename__ = "photo_object_cleanup"

    prefix: Mapped[str] = mapped_column(String(220), primary_key=True)
    next_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
