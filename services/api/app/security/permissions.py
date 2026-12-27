from collections import defaultdict
from dataclasses import dataclass
from datetime import timedelta
from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.identity import Organization, OrganizationMember, RolePermission, User, WebSession
from app.security.auth_errors import AuthError
from app.security.web_session import find_session, get_cookie, now_utc
from app.services.auth_audit import audit


def database(request: Request):
    with Session(request.app.state.engine) as db:
        yield db


DB = Annotated[Session, Depends(database)]


@dataclass(frozen=True)
class Grant:
    organization: Organization
    role: str
    permissions: frozenset[str]


@dataclass(frozen=True)
class Principal:
    session: WebSession
    user: User
    permissions: frozenset[str]
    organizations: dict[UUID, Grant]

    def can_open(self, portal: str) -> bool:
        permission = f"portal:{portal}"
        return permission in self.permissions or (
            portal == "admin" and any(permission in grant.permissions for grant in self.organizations.values())
        )


def scoped_memberships(user_id: UUID):
    return select(Organization, OrganizationMember.role_code).join(OrganizationMember).where(
        OrganizationMember.user_id == user_id, OrganizationMember.status == "active",
        Organization.status == "active",
    ).order_by(Organization.name, Organization.id)


def load_principal(db: Session, session: WebSession, user: User) -> Principal:
    memberships = db.execute(scoped_memberships(user.id)).all()
    roles = {user.role_code, *(role for _, role in memberships)}
    permissions: dict[str, set[str]] = defaultdict(set)
    for role, permission in db.execute(select(RolePermission.role_code, RolePermission.permission_code)
                                       .where(RolePermission.role_code.in_(roles))):
        permissions[role].add(permission)
    return Principal(session, user, frozenset(permissions[user.role_code]), {
        org.id: Grant(org, role, frozenset(permissions[role])) for org, role in memberships
    })


def current_principal(request: Request, db: DB) -> Principal:
    token = get_cookie(request, "session")
    entry = find_session(db, token) if token else None
    if entry is None:
        if request.url.path in {"/api/v1/auth/portals/admin", "/api/v1/auth/portals/superadmin"} or request.method in {"PUT", "PATCH"}:
            audit(db, "access.denied", "denied", reason="unauthenticated", request_id=request.state.request_id)
            db.commit()
        raise AuthError(401, "unauthenticated", "Sign in to continue")
    return load_principal(db, *entry)


Current = Annotated[Principal, Depends(current_principal)]


def deny(request: Request, db: Session, principal: Principal, reason: str) -> None:
    audit(db, "access.denied", "denied", actor_id=principal.user.id, reason=reason,
          request_id=request.state.request_id)
    db.commit()
    raise AuthError(403, "forbidden", "Access denied")


def require_platform(request: Request, db: Session, principal: Principal, permission: str) -> None:
    if permission not in principal.permissions:
        deny(request, db, principal, permission)
    if principal.session.created_at < now_utc() - timedelta(minutes=10):
        deny(request, db, principal, "reauthentication_required")
