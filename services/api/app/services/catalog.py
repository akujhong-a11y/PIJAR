from datetime import datetime, timedelta
from secrets import token_urlsafe
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.catalog import Event, EventInvitation, GalleryAccess
from app.models.identity import Organization
from app.schemas.catalog import InvitationCreate, ReadScope
from app.security.auth_errors import AuthError
from app.security.permissions import Principal
from app.security.web_session import now_utc, token_digest


def managed_organizations(principal: Principal) -> tuple[UUID, ...]:
    return tuple(
        org_id for org_id, grant in principal.organizations.items()
        if grant.role == "ADMIN" and "event:manage" in grant.permissions
    )


def active_access(now: datetime):
    return (
        GalleryAccess.permission == "event:read",
        GalleryAccess.expires_at > now,
        GalleryAccess.revoked_at.is_(None),
        EventInvitation.expires_at > now,
        EventInvitation.revoked_at.is_(None),
    )


def scoped_events(principal: Principal, scope: ReadScope):
    managed = Event.org_id.in_(managed_organizations(principal))
    participant = participant_event_access(principal.user.id)
    access = managed if scope == "managed" else participant if scope == "participant" else or_(managed, participant)
    return select(Event).join(Organization, Organization.id == Event.org_id).where(
        Organization.status == "active", access
    )


def participant_event_access(user_id: UUID):
    return (Event.status == "published") & select(GalleryAccess.event_id).join(
        EventInvitation, EventInvitation.id == GalleryAccess.invitation_id
    ).where(
        GalleryAccess.org_id == Event.org_id,
        GalleryAccess.event_id == Event.id,
        GalleryAccess.user_id == user_id,
        *active_access(now_utc()),
    ).exists()


def missing() -> AuthError:
    return AuthError(404, "not_found", "Resource not found")


def get_event(db: Session, principal: Principal, event_id: UUID, scope: ReadScope, *, lock=False) -> Event:
    query = scoped_events(principal, scope).where(Event.id == event_id)
    event = db.scalar(query.with_for_update(of=Event) if lock else query)
    if event is None:
        raise missing()
    return event


def issue_invitation(event: Event, body: InvitationCreate) -> tuple[EventInvitation, str]:
    token = token_urlsafe(32)
    return EventInvitation(
        org_id=event.org_id, event_id=event.id, token_hash=token_digest(token),
        usage_limit=body.usage_limit, expires_at=now_utc() + timedelta(hours=body.valid_hours),
    ), token


def redeem_invitation(db: Session, principal: Principal, token: str) -> tuple[Event, bool]:
    invalid = AuthError(404, "invitation_unavailable", "Invitation is unavailable")
    digest = token_digest(token)
    event = db.scalar(select(Event).join(
        EventInvitation, (EventInvitation.event_id == Event.id) & (EventInvitation.org_id == Event.org_id)
    ).join(Organization, Organization.id == Event.org_id).where(
        EventInvitation.token_hash == digest, Event.status == "published", Organization.status == "active"
    ).with_for_update(of=Event))
    if event is None:
        raise invalid

    invitation = db.scalar(select(EventInvitation).where(
        EventInvitation.token_hash == digest, EventInvitation.event_id == event.id
    ))
    now = now_utc()
    if invitation is None or invitation.revoked_at is not None or invitation.expires_at <= now:
        raise invalid

    active = db.scalar(select(GalleryAccess).join(
        EventInvitation, EventInvitation.id == GalleryAccess.invitation_id
    ).where(
        GalleryAccess.event_id == event.id, GalleryAccess.user_id == principal.user.id, *active_access(now)
    ))
    if active is not None:
        return event, False
    if invitation.used_count >= invitation.usage_limit:
        raise invalid

    grant = db.get(GalleryAccess, (event.id, principal.user.id, "event:read"))
    if grant is None:
        grant = GalleryAccess(org_id=event.org_id, event_id=event.id, user_id=principal.user.id)
        db.add(grant)
    grant.invitation_id = invitation.id
    grant.expires_at = invitation.expires_at
    grant.revoked_at = None
    invitation.used_count += 1
    return event, True
