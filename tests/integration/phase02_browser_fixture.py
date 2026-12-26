"""Create isolated test session digests from Playwright's private subprocess pipe."""

from datetime import timedelta
from json import load
from os import environ
from secrets import token_hex
from sys import stdin

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import DatabaseSettings
from app.core.database import make_engine
from app.manage import create_organization
from app.models.identity import OrganizationMember, User, WebSession
from app.security.web_session import now_utc, token_digest


def main():
    assert environ.get("APP_ENV") == "test" and environ.get("POSTGRES_HOST") == "postgres-auth-test"
    assert environ.get("POSTGRES_DB") == "pijar_phase02_test"
    digests = {role: token_digest(token) for role, token in load(stdin).items()}
    assert set(digests) == {"client", "admin", "superadmin"}
    engine = make_engine(DatabaseSettings(postgres_user=environ["PIJAR_TEST_POSTGRES_USER"],
                                          postgres_password=environ["PIJAR_TEST_POSTGRES_PASSWORD"]))
    try:
        with Session(engine) as db, db.begin():
            assert db.scalar(text("SELECT current_database()")) == "pijar_phase02_test"
            existing = db.scalar(select(User).where(User.role_code == "SUPERADMIN"))
            assert existing and existing.email.endswith("@example.test")
            identifier = token_hex(6)
            client = User(email=f"browser-client-{identifier}@example.test", display_name="Fixture Peserta")
            admin = User(email=f"browser-admin-{identifier}@example.test", display_name="Fixture Penyelenggara")
            db.add_all([client, admin])
            db.flush()
            organization = create_organization(db, f"browser-{identifier}", "Fixture Browser Organization")
            db.add(OrganizationMember(org_id=organization, user_id=admin.id, role_code="ADMIN"))
            disabled = create_organization(db, f"browser-disabled-{identifier}", "Fixture Disabled Membership")
            db.add(OrganizationMember(org_id=disabled, user_id=admin.id, role_code="ADMIN", status="disabled"))
            now = now_utc()
            for role, user in (("client", client), ("admin", admin), ("superadmin", existing)):
                db.add(WebSession(user_id=user.id, token_digest=digests[role], created_at=now,
                                  expires_at=now + timedelta(minutes=3)))
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
