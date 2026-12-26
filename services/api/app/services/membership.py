from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.identity import Organization, OrganizationMember, User, WebSession
from app.security.web_session import now_utc
from app.services.auth_audit import audit


class MembershipNotFound(Exception):
    pass


def set_membership(db: Session, org_id: UUID, user_id: UUID, role: str, status: str,
                   *, actor_id: UUID | None = None, request_id: str | None = None) -> bool:
    org = db.get(Organization, org_id)
    target = db.scalar(select(User).where(User.id == user_id).with_for_update())
    if not org or org.status != "active" or not target:
        raise MembershipNotFound
    membership = db.get(OrganizationMember, (org_id, user_id))
    had_admin_access = membership and membership.role_code == "ADMIN" and membership.status == "active"
    if not membership:
        db.add(OrganizationMember(org_id=org_id, user_id=user_id, role_code=role, status=status))
        action = "role.assigned"
    elif (membership.role_code, membership.status) != (role, status):
        action = "role.changed" if membership.role_code != role else "membership.status_changed"
        membership.role_code, membership.status = role, status
    else:
        return False
    source = "local_" if actor_id is None else ""
    audit(db, action, "success", actor_id=actor_id, subject_id=user_id, org_id=org_id,
          reason=f"{source}{role.lower()}_{status}", request_id=request_id)
    if not had_admin_access and role == "ADMIN" and status == "active":
        db.execute(update(WebSession).where(WebSession.user_id == user_id, WebSession.revoked_at.is_(None))
                   .values(revoked_at=now_utc()))
        audit(db, "session.revoked", "success", actor_id=actor_id, subject_id=user_id, org_id=org_id,
              reason="admin_granted", request_id=request_id)
    return True
