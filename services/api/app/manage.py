import argparse
import re
from uuid import UUID

from sqlalchemy import select, text, update
from sqlalchemy.orm import Session

from app.core.config import DatabaseSettings
from app.core.database import make_engine
from app.models.identity import OAuthAccount, Organization, User, WebSession
from app.security.web_session import now_utc
from app.services.auth_audit import audit
from app.services.membership import MembershipNotFound, set_membership


def bootstrap_superadmin(db: Session, user_id: UUID) -> bool:
    db.execute(text("SELECT pg_advisory_xact_lock(1196811627)"))
    user = db.scalar(select(User).join(OAuthAccount).where(
        User.id == user_id, User.status == "active", OAuthAccount.provider == "google"
    ).with_for_update(of=User))
    if user is None:
        raise ValueError("An active Google-linked account is required")
    if user.role_code == "SUPERADMIN":
        return False
    if db.scalar(select(User.id).where(User.role_code == "SUPERADMIN").limit(1)):
        raise ValueError("Initial SUPERADMIN is already assigned")
    user.role_code = "SUPERADMIN"
    audit(db, "role.assigned", "success", subject_id=user.id, reason="local_bootstrap")
    db.execute(update(WebSession).where(WebSession.user_id == user.id, WebSession.revoked_at.is_(None))
               .values(revoked_at=now_utc()))
    audit(db, "session.revoked", "success", subject_id=user.id, reason="local_bootstrap")
    return True


def create_organization(db: Session, slug: str, name: str) -> UUID:
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or len(slug) > 64 or not 0 < len(name.strip()) <= 160:
        raise ValueError("Provide a valid organization slug and name")
    existing = db.scalar(select(Organization).where(Organization.slug == slug))
    if existing:
        if existing.name != name.strip():
            raise ValueError("Organization slug is already registered")
        return existing.id
    org = Organization(slug=slug, name=name.strip())
    db.add(org)
    db.flush()
    audit(db, "organization.created", "success", org_id=org.id, reason="local_operator")
    return org.id


def main() -> None:
    parser = argparse.ArgumentParser(description="PIJAR local identity administration")
    commands = parser.add_subparsers(dest="command", required=True)
    bootstrap = commands.add_parser("bootstrap-superadmin")
    bootstrap.add_argument("--user-id", required=True, type=UUID)
    organization = commands.add_parser("create-organization")
    organization.add_argument("--slug", required=True)
    organization.add_argument("--name", required=True)
    membership = commands.add_parser("set-membership")
    membership.add_argument("--organization-id", required=True, type=UUID)
    membership.add_argument("--user-id", required=True, type=UUID)
    membership.add_argument("--role", required=True, choices=("CLIENT", "ADMIN"))
    membership.add_argument("--status", required=True, choices=("active", "disabled"))
    args = parser.parse_args()
    engine = make_engine(DatabaseSettings())
    try:
        with Session(engine) as db, db.begin():
            if args.command == "bootstrap-superadmin":
                changed = bootstrap_superadmin(db, args.user_id)
                message = "SUPERADMIN assigned" if changed else "SUPERADMIN already assigned to this account"
            elif args.command == "create-organization":
                message = f"Organization ID: {create_organization(db, args.slug, args.name)}"
            else:
                changed = set_membership(db, args.organization_id, args.user_id, args.role, args.status)
                message = "Membership saved" if changed else "Membership already has the requested settings"
        print(message)
    except ValueError as exc:
        parser.exit(1, f"{exc}\n")
    except MembershipNotFound:
        parser.exit(1, "An active organization and existing account are required\n")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
