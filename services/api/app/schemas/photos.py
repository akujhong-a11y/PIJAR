from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictBool

from app.services.photo_jobs import retryable


class BatchView(BaseModel):
    id: UUID
    album_id: UUID
    source: Literal["images", "zip", "drive"]
    status: Literal["receiving", "queued", "running", "succeeded", "partial", "failed"]
    attempts: int
    total: int
    ready: int
    duplicates: int
    rejected: int
    error_code: str | None
    can_retry: bool
    created_at: datetime

    @classmethod
    def from_batch(cls, batch):
        return cls.model_validate(
            {**{name: getattr(batch, name) for name in cls.model_fields if name != "can_retry"},
             "can_retry": retryable(batch)}
        )


class PhotoVisibility(BaseModel):
    model_config = ConfigDict(extra="forbid")
    participant_visible: StrictBool


class PhotoView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    width: int
    height: int
    mime: str
    created_at: datetime
    can_download: bool = Field(validation_alias="participant_downloadable")


class ManagedPhotoView(PhotoView):
    participant_visible: bool


class DownloadPermission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    photo_ids: list[UUID] = Field(min_length=1, max_length=100)
    enabled: StrictBool
    acknowledge_metadata: StrictBool = False


class DownloadCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["original", "selection", "album"]
    photo_ids: list[UUID] = Field(default_factory=list, max_length=1000)


class DownloadView(BaseModel):
    id: UUID
    mode: Literal["original", "zip"]
    status: Literal["queued", "running", "ready", "failed"]
    total: int
    progress: int
    can_retry: bool
    error_code: str | None
    expires_at: datetime


class DownloadPage(BaseModel):
    items: list[DownloadView]
    next: str | None
