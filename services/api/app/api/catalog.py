from typing import Annotated, TypeVar
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.api.auth import rate_limit, require_origin
from app.models.catalog import Album, Event, EventInvitation
from app.models.identity import Organization
from app.schemas.catalog import (
    AlbumView, AlbumWrite, EventCreate, EventUpdate, EventView, InvitationCreate,
    InvitationRedeem, InvitationView, IssuedInvitation, Page, ReadScope,
)
from app.security.auth_errors import AuthError
from app.security.permissions import Current, DB
from app.security.web_session import now_utc
from app.services.auth_audit import audit
from app.services.catalog import get_event, issue_invitation, managed_organizations, missing, redeem_invitation, scoped_events

from app.services.photo_jobs import assert_no_active_upload

router = APIRouter(prefix="/api/v1", tags=["events and albums"])
write = [Depends(require_origin)]
Limit = Annotated[int, Query(ge=1, le=100)]
T = TypeVar("T", bound=BaseModel)


def page(db: DB, query, model, view: type[T], after: UUID | None, limit: int) -> Page[T]:
    if after is not None:
        query = query.where(model.id > after)
    rows = db.scalars(query.order_by(model.id).limit(limit + 1)).all()
    return Page(items=[view.model_validate(row) for row in rows[:limit]],
                next=rows[limit - 1].id if len(rows) > limit else None)


def record(db: DB, request: Request, principal: Current, action: str, org_id: UUID, resource_id: UUID) -> None:
    audit(db, action, "success", actor_id=principal.user.id, org_id=org_id,
          reason=str(resource_id), request_id=request.state.request_id)


def save_event(db: DB, event: Event) -> EventView:
    try:
        db.flush()
    except IntegrityError as error:
        if getattr(getattr(error.orig, "diag", None), "constraint_name", None) != "uq_events_org_slug":
            raise
        db.rollback()
        raise AuthError(409, "slug_taken", "Event slug is already used in this organization") from None
    result = EventView.model_validate(event)
    db.commit()
    return result


@router.get("/events")
def list_events(db: DB, principal: Current, scope: ReadScope = "all", org_id: UUID | None = None,
                after: UUID | None = None, limit: Limit = 25) -> Page[EventView]:
    query = scoped_events(principal, scope)
    if org_id is not None:
        query = query.where(Event.org_id == org_id)
    return page(db, query, Event, EventView, after, limit)


@router.post("/events", status_code=201, dependencies=write)
def create_event(body: EventCreate, request: Request, db: DB, principal: Current) -> EventView:
    if body.org_id not in managed_organizations(principal) or db.scalar(select(Organization.id).where(
        Organization.id == body.org_id, Organization.status == "active"
    )) is None:
        raise missing()
    event = Event(id=uuid4(), **body.model_dump())
    db.add(event)
    record(db, request, principal, "event.created", event.org_id, event.id)
    return save_event(db, event)


@router.get("/events/{event_id}")
def read_event(event_id: UUID, db: DB, principal: Current, scope: ReadScope = "all") -> EventView:
    return EventView.model_validate(get_event(db, principal, event_id, scope))


@router.patch("/events/{event_id}", dependencies=write)
def update_event(event_id: UUID, body: EventUpdate, request: Request, db: DB, principal: Current) -> EventView:
    event = get_event(db, principal, event_id, "managed", lock=True)
    for key, value in body.model_dump(exclude_unset=True).items():
        setattr(event, key, value)
    record(db, request, principal, "event.updated", event.org_id, event.id)
    return save_event(db, event)


@router.delete("/events/{event_id}", status_code=204, dependencies=write)
def delete_event(event_id: UUID, request: Request, db: DB, principal: Current) -> Response:
    event = get_event(db, principal, event_id, "managed", lock=True)
    assert_no_active_upload(db, event.id)
    record(db, request, principal, "event.deleted", event.org_id, event.id)
    db.delete(event)
    db.commit()
    return Response(status_code=204)


def album_query(event: Event):
    return select(Album).where(Album.org_id == event.org_id, Album.event_id == event.id)


@router.get("/events/{event_id}/albums")
def list_albums(event_id: UUID, db: DB, principal: Current, scope: ReadScope = "all",
                after: UUID | None = None, limit: Limit = 25, album_id: UUID | None = None) -> Page[AlbumView]:
    event = get_event(db, principal, event_id, scope)
    query = album_query(event)
    if album_id is not None:
        query = query.where(Album.id == album_id)
    return page(db, query, Album, AlbumView, after, limit)


@router.post("/events/{event_id}/albums", status_code=201, dependencies=write)
def create_album(event_id: UUID, body: AlbumWrite, request: Request, db: DB, principal: Current) -> AlbumView:
    event = get_event(db, principal, event_id, "managed", lock=True)
    album = Album(org_id=event.org_id, event_id=event.id, title=body.title)
    db.add(album)
    db.flush()
    result = AlbumView.model_validate(album)
    record(db, request, principal, "album.created", event.org_id, album.id)
    db.commit()
    return result


def manage_album(db: DB, principal: Current, album_id: UUID) -> Album:
    context = db.scalar(select(Album.event_id).where(
        Album.id == album_id,
        Album.event_id.in_(scoped_events(principal, "managed").with_only_columns(Event.id)),
    ))
    if context is None:
        raise missing()
    event = get_event(db, principal, context, "managed", lock=True)
    album = db.scalar(album_query(event).where(Album.id == album_id))
    if album is None:
        raise missing()
    return album


@router.patch("/albums/{album_id}", dependencies=write)
def update_album(album_id: UUID, body: AlbumWrite, request: Request, db: DB, principal: Current) -> AlbumView:
    album = manage_album(db, principal, album_id)
    album.title = body.title
    result = AlbumView.model_validate(album)
    record(db, request, principal, "album.updated", album.org_id, album.id)
    db.commit()
    return result


@router.delete("/albums/{album_id}", status_code=204, dependencies=write)
def delete_album(album_id: UUID, request: Request, db: DB, principal: Current) -> Response:
    album = manage_album(db, principal, album_id)
    assert_no_active_upload(db, album.event_id, album.id)
    record(db, request, principal, "album.deleted", album.org_id, album.id)
    db.delete(album)
    db.commit()
    return Response(status_code=204)


def invitation_query(event: Event):
    return select(EventInvitation).where(EventInvitation.org_id == event.org_id, EventInvitation.event_id == event.id)


@router.get("/events/{event_id}/invitations")
def list_invitations(event_id: UUID, db: DB, principal: Current,
                     after: UUID | None = None, limit: Limit = 25) -> Page[InvitationView]:
    event = get_event(db, principal, event_id, "managed")
    return page(db, invitation_query(event), EventInvitation, InvitationView, after, limit)


@router.post("/events/{event_id}/invitations", status_code=201, dependencies=write)
def create_invitation(event_id: UUID, body: InvitationCreate, request: Request,
                      db: DB, principal: Current) -> IssuedInvitation:
    event = get_event(db, principal, event_id, "managed", lock=True)
    if event.status != "published":
        raise AuthError(409, "event_not_published", "Publish the event before issuing invitations")
    invitation, token = issue_invitation(event, body)
    db.add(invitation)
    db.flush()
    result = IssuedInvitation(**InvitationView.model_validate(invitation).model_dump(), token=token)
    record(db, request, principal, "invitation.created", event.org_id, invitation.id)
    db.commit()
    return result


@router.delete("/events/{event_id}/invitations/{invitation_id}", status_code=204, dependencies=write)
def revoke_invitation(event_id: UUID, invitation_id: UUID, request: Request, db: DB, principal: Current) -> Response:
    event = get_event(db, principal, event_id, "managed", lock=True)
    invitation = db.scalar(invitation_query(event).where(EventInvitation.id == invitation_id))
    if invitation is None:
        raise missing()
    if invitation.revoked_at is None:
        invitation.revoked_at = now_utc()
        record(db, request, principal, "invitation.revoked", event.org_id, invitation.id)
        db.commit()
    return Response(status_code=204)


@router.post("/invitations/redeem", dependencies=write)
def redeem(body: InvitationRedeem, request: Request, db: DB, principal: Current) -> EventView:
    rate_limit(request, "invitation_redeem")
    event, created = redeem_invitation(db, principal, body.token)
    result = EventView.model_validate(event)
    if created:
        record(db, request, principal, "invitation.redeemed", event.org_id, event.id)
    db.commit()
    return result
