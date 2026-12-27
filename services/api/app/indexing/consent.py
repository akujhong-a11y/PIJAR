from datetime import timedelta

from sqlalchemy import delete, select, update

from app.models.catalog import Event, EventInvitation, GalleryAccess
from app.models.identity import Organization, User
from app.models.indexing import Consent, IndexedFace, IndexingJob
from app.models.photos import Photo
from app.security.web_session import now_utc
from app.services.catalog import active_access

POLICY_VERSION = "face-index-05a-v1"
CONSENT_LIFETIME = timedelta(days=30)
MAX_PHOTO_CONSENTS = 32


def eligible_subject(consent, now):
    return select(GalleryAccess.user_id).join(
        EventInvitation, EventInvitation.id == GalleryAccess.invitation_id
    ).join(User, User.id == GalleryAccess.user_id).where(
        GalleryAccess.org_id == consent.org_id, GalleryAccess.event_id == consent.event_id,
        GalleryAccess.user_id == consent.subject_id, User.status == "active", *active_access(now),
    ).exists()


def eligible_photo(consent):
    return select(Photo.id).join(Event, Event.id == Photo.event_id).join(
        Organization, Organization.id == Photo.org_id
    ).where(
        Photo.id == consent.photo_id, Photo.org_id == consent.org_id, Photo.event_id == consent.event_id,
        Photo.status == "ready", Photo.participant_visible.is_(True),
        Event.status == "published", Organization.status == "active",
    ).exists()


def eligible(consent, now):
    return (consent.revoked_at.is_(None) & (consent.expires_at > now) &
            eligible_subject(consent, now) & eligible_photo(consent))


def retire(db, consent: Consent, now) -> None:
    if consent.revoked_at is not None:
        return
    consent.revoked_at = now
    consent.x = consent.y = consent.w = consent.h = None
    db.execute(delete(IndexedFace).where(IndexedFace.consent_id == consent.id))
    db.execute(update(IndexingJob).where(IndexingJob.consent_id == consent.id).values(
        state="cancelled", retryable=False, failure="consent_unavailable",
        lease_id=None, lease_until=None,
    ))


def retire_ineligible(db, now=None) -> list[Consent]:
    now = now if now is not None else now_utc()
    consents = db.scalars(select(Consent).where(
        Consent.revoked_at.is_(None), ~eligible(Consent, now),
    ).order_by(Consent.expires_at, Consent.id).limit(40).with_for_update(skip_locked=True)).all()
    for consent in consents:
        retire(db, consent, now)
    return list(consents)
