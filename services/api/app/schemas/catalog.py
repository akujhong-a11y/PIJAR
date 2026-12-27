from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, computed_field, model_validator

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Slug = Annotated[str, StringConstraints(min_length=1, max_length=64, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
EventStatus = Literal["draft", "published", "archived"]
ReadScope = Literal["all", "managed", "participant"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class EventCreate(Input):
    org_id: UUID
    title: Title
    slug: Slug
    description: Description = ""


class EventUpdate(Input):
    title: Title | None = None
    slug: Slug | None = None
    description: Description | None = None
    status: EventStatus | None = None

    @model_validator(mode="after")
    def nonempty_update(self):
        changes = self.model_dump(exclude_unset=True)
        if not changes or any(value is None for value in changes.values()):
            raise ValueError("Supply at least one non-null field")
        return self


class AlbumWrite(Input):
    title: Title


class InvitationCreate(Input):
    valid_hours: Annotated[int, Field(ge=1, le=168, strict=True)] = 24
    usage_limit: Annotated[int, Field(ge=1, le=100, strict=True)] = 1


class InvitationRedeem(Input):
    token: Annotated[str, StringConstraints(min_length=43, max_length=43, pattern=r"^[A-Za-z0-9_-]+$")]


class EventView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    org_id: UUID
    title: str
    slug: str
    description: str
    status: EventStatus
    created_at: datetime


class AlbumView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    org_id: UUID
    event_id: UUID
    title: str
    created_at: datetime


class InvitationView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    expires_at: datetime
    revoked_at: datetime | None
    usage_limit: int
    used_count: int

    @computed_field
    @property
    def status(self) -> Literal["revoked", "expired", "exhausted", "active"]:
        if self.revoked_at is not None:
            return "revoked"
        if self.expires_at <= datetime.now(timezone.utc):
            return "expired"
        return "exhausted" if self.used_count >= self.usage_limit else "active"


class IssuedInvitation(InvitationView):
    token: str


class Page[T](BaseModel):
    items: list[T]
    next: UUID | None
