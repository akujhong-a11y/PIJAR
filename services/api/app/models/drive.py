from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, DateTime, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.identity import Base, CreatedAt


class DriveGrant(Base):
    __tablename__ = "drive_grants"

    org_id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(primary_key=True)
    generation: Mapped[UUID]
    refresh_ciphertext: Mapped[str] = mapped_column(Text)


class DriveImport(CreatedAt, Base):
    __tablename__ = "drive_imports"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    org_id: Mapped[UUID]
    event_id: Mapped[UUID]
    album_id: Mapped[UUID]
    actor_id: Mapped[UUID]
    grant_generation: Mapped[UUID | None]
    batch_id: Mapped[UUID | None]
    selection_ids: Mapped[list[str] | None] = mapped_column(JSONB)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class DriveItem(Base):
    __tablename__ = "drive_import_items"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    import_id: Mapped[UUID]
    ordinal: Mapped[int]
    source_id: Mapped[str] = mapped_column(String(128))
    resource_key: Mapped[str | None] = mapped_column(Text)
    source_version: Mapped[str | None] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(180))
    mime: Mapped[str] = mapped_column(String(16))
    byte_size: Mapped[int] = mapped_column(BigInteger)
    status: Mapped[str] = mapped_column(String(12))
    attempts: Mapped[int] = mapped_column(server_default="0")
    error_code: Mapped[str | None] = mapped_column(String(32))
    retry_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    retryable: Mapped[bool] = mapped_column(server_default="false")
