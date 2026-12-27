from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, ForeignKeyConstraint, String, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.identity import Base, CreatedAt


class Event(CreatedAt, Base):
    __tablename__ = "events"
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    org_id: Mapped[UUID] = mapped_column(ForeignKey("organizations.id"))
    title: Mapped[str] = mapped_column(String(160))
    slug: Mapped[str] = mapped_column(String(64))
    description: Mapped[str] = mapped_column(String(2000), server_default="")
    status: Mapped[str] = mapped_column(String(16), server_default="draft")


class Album(CreatedAt, Base):
    __tablename__ = "albums"
    __table_args__ = (ForeignKeyConstraint(["org_id", "event_id"], ["events.org_id", "events.id"]),)
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    org_id: Mapped[UUID] = mapped_column(Uuid)
    event_id: Mapped[UUID] = mapped_column(Uuid)
    title: Mapped[str] = mapped_column(String(160))


class EventInvitation(CreatedAt, Base):
    __tablename__ = "event_invitations"
    __table_args__ = (ForeignKeyConstraint(["org_id", "event_id"], ["events.org_id", "events.id"]),)
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    org_id: Mapped[UUID] = mapped_column(Uuid)
    event_id: Mapped[UUID] = mapped_column(Uuid)
    token_hash: Mapped[str] = mapped_column(String(64))
    usage_limit: Mapped[int]
    used_count: Mapped[int] = mapped_column(server_default=text("0"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class GalleryAccess(CreatedAt, Base):
    __tablename__ = "gallery_access"
    __table_args__ = (ForeignKeyConstraint(
        ["org_id", "event_id", "invitation_id"],
        ["event_invitations.org_id", "event_invitations.event_id", "event_invitations.id"],
    ),)
    org_id: Mapped[UUID] = mapped_column(Uuid)
    event_id: Mapped[UUID] = mapped_column(Uuid, primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    invitation_id: Mapped[UUID] = mapped_column(Uuid)
    permission: Mapped[str] = mapped_column(String(32), primary_key=True, default="event:read")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
