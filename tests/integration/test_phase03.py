"""Exercise the event catalog against disposable PostgreSQL and real session guards."""

import asyncio
import os
from contextlib import asynccontextmanager
from datetime import timedelta
from pathlib import Path
from secrets import token_urlsafe
from uuid import uuid4

import httpx
import pytest
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from pydantic import SecretStr
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.database import make_engine
from app.main import create_app
from app.models.catalog import Album, EventInvitation, GalleryAccess
from app.models.identity import AuditLog, Organization, OrganizationMember, User, WebSession
from app.security.web_session import now_utc, token_digest

pytestmark = pytest.mark.skipif(
    os.environ.get("POSTGRES_HOST") != "postgres-auth-test", reason="Use the disposable auth test database",
)
PREFIX = "/api/v1"


@pytest.fixture
def anyio_backend():
    return "asyncio"


def migrate(config, revision, method=command.upgrade):
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("POSTGRES_USER", os.environ["PIJAR_TEST_POSTGRES_USER"])
        patch.setenv("POSTGRES_PASSWORD", os.environ["PIJAR_TEST_POSTGRES_PASSWORD"])
        method(config, revision)


@pytest.fixture(scope="module")
def database():
    settings = Settings()
    assert settings.postgres_host == "postgres-auth-test" and settings.postgres_db == "pijar_phase02_test"
    engine = make_engine(settings.model_copy(update={
        "postgres_user": os.environ["PIJAR_TEST_POSTGRES_USER"],
        "postgres_password": SecretStr(os.environ["PIJAR_TEST_POSTGRES_PASSWORD"]),
    }))
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT current_database()")) == "pijar_phase02_test"
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    migrate(config, "head")
    yield settings, engine, config
    engine.dispose()


@pytest.fixture
def identities(database):
    _, engine, _ = database
    with Session(engine) as db, db.begin():
        label = uuid4().hex[:10]
        orgs = [Organization(name=f"Fixture {side}", slug=f"phase03-{side}-{label}") for side in ("a", "b")]
        users = {name: User(email=f"{name}-{label}@example.test", display_name=f"Phase 03 {name}")
                 for name in ("admin_a", "admin_b", "client", "other", "owner", "disabled")}
        users["owner"].role_code = "SUPERADMIN"
        db.add_all([*orgs, *users.values()])
        db.flush()
        db.add_all([
            OrganizationMember(org_id=orgs[0].id, user_id=users["admin_a"].id, role_code="ADMIN"),
            OrganizationMember(org_id=orgs[1].id, user_id=users["admin_b"].id, role_code="ADMIN"),
            OrganizationMember(org_id=orgs[0].id, user_id=users["disabled"].id, role_code="ADMIN", status="disabled"),
        ])
        tokens = {name: token_urlsafe(32) for name in users}
        now = now_utc()
        for name, user in users.items():
            db.add(WebSession(user_id=user.id, token_digest=token_digest(tokens[name]),
                              created_at=now, expires_at=now + timedelta(hours=1)))
        return tuple(org.id for org in orgs), tokens, users["admin_a"].id


@asynccontextmanager
async def runtime(settings):
    app = create_app(settings)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=settings.web_base_url) as client:
            yield client


def headers(settings, token=None, *, origin=True):
    result = {"Origin": settings.web_base_url} if origin else {}
    if token:
        cookie = "__Host-pijar_session" if settings.secure_cookie else "pijar_session"
        result["Cookie"] = f"{cookie}={token}"
    return result


async def event(client, access, org_id, slug, *, publish=True):
    response = await client.post(f"{PREFIX}/events", headers=access,
                                 json={"org_id": str(org_id), "title": "Acara uji", "slug": slug})
    assert response.status_code == 201, response.text
    item = response.json()
    assert item["status"] == "draft"
    if publish:
        result = await client.patch(f"{PREFIX}/events/{item['id']}", headers=access, json={"status": "published"})
        assert result.status_code == 200, result.text
    return item["id"]


def test_reversible_catalog_migration_preserves_identity(database, identities):
    _, engine, config = database
    _, _, member_id = identities
    migrate(config, "0002_identity_and_rbac", command.downgrade)
    try:
        with engine.connect() as conn:
            assert conn.scalar(text("SELECT to_regclass('events') IS NULL"))
            assert conn.scalar(text("SELECT count(*) FROM organization_members WHERE user_id=:member"), {"member": member_id}) == 1
            assert conn.scalar(text("SELECT count(*) FROM users WHERE id=:member"), {"member": member_id}) == 1
    finally:
        migrate(config, "head")
    with engine.connect() as conn:
        assert conn.scalar(text("SELECT version_num FROM alembic_version")) == ScriptDirectory.from_config(config).get_current_head()
        assert conn.scalar(text("SELECT to_regclass('event_invitations') IS NOT NULL"))


@pytest.mark.anyio
async def test_catalog_crud_validation_and_tenant_boundaries(database, identities):
    settings, engine, _ = database
    (org_a, org_b), tokens, _ = identities
    auth = {name: headers(settings, value) for name, value in tokens.items()}
    async with runtime(settings) as api:
        create_body = {"org_id": str(org_a), "title": "  Dokumentasi  ", "slug": "dokumentasi"}
        assert (await api.get(f"{PREFIX}/events")).status_code == 401
        assert (await api.post(f"{PREFIX}/events", json=create_body, headers=headers(settings))).status_code == 401
        assert (await api.post(f"{PREFIX}/events", json=create_body, headers=headers(settings, tokens["admin_a"], origin=False))).status_code == 403
        for name in ("client", "owner", "admin_b", "disabled"):
            assert (await api.post(f"{PREFIX}/events", json=create_body, headers=auth[name])).status_code == 404
        for change in ({"slug": "../unsafe"}, {"title": "  "}, {"status": "published"}):
            assert (await api.post(f"{PREFIX}/events", json=create_body | change, headers=auth["admin_a"])).status_code == 422
        response = await api.post(f"{PREFIX}/events", json=create_body, headers=auth["admin_a"])
        assert response.status_code == 201, response.text
        assert response.json()["title"] == "Dokumentasi"
        assert response.headers["cache-control"] == "no-store"
        identifier = response.json()["id"]
        outside = await event(api, auth["admin_b"], org_b, "dokumentasi")
        assert (await api.post(f"{PREFIX}/events", json=create_body, headers=auth["admin_a"])).status_code == 409
        assert (await api.patch(f"{PREFIX}/events/{identifier}", headers=auth["admin_a"], json={"status": "live"})).status_code == 422
        assert (await api.patch(f"{PREFIX}/events/{identifier}", headers=auth["admin_a"], json={"org_id": str(org_b)})).status_code == 422
        assert (await api.patch(f"{PREFIX}/events/{identifier}", headers=auth["admin_a"], json={"status": "published", "title": "Acara resmi"})).json()["title"] == "Acara resmi"
        other_managed_event = await event(api, auth["admin_a"], org_a, "acara-kedua")
        first = (await api.get(f"{PREFIX}/events?scope=managed&limit=1", headers=auth["admin_a"])).json()
        second = (await api.get(f"{PREFIX}/events", params={"scope": "managed", "limit": 1, "after": first["next"]}, headers=auth["admin_a"])).json()
        assert first["next"] and second["next"] is None
        assert outside not in [item["id"] for item in first["items"] + second["items"]]
        created = await api.post(f"{PREFIX}/events/{identifier}/albums", headers=auth["admin_a"], json={"title": "Album awal"})
        assert created.status_code == 201, created.text
        album_id = created.json()["id"]
        assert (await api.patch(f"{PREFIX}/albums/{album_id}", headers=auth["admin_a"], json={"title": "Album baru"})).json()["title"] == "Album baru"
        assert (await api.get(f"{PREFIX}/events/{identifier}/albums", headers=auth["admin_a"])).json()["items"][0]["id"] == album_id
        exact = {"scope": "managed", "album_id": album_id}
        result = await api.get(f"{PREFIX}/events/{identifier}/albums", params=exact, headers=auth["admin_a"])
        assert [item["id"] for item in result.json()["items"]] == [album_id]
        wrong_event = await api.get(f"{PREFIX}/events/{other_managed_event}/albums", params=exact, headers=auth["admin_a"])
        assert wrong_event.json() == {"items": [], "next": None}
        foreign = await api.get(f"{PREFIX}/events/{identifier}/albums", params=exact, headers=auth["admin_b"])
        assert foreign.status_code == 404
        for name in ("admin_b", "client", "owner", "disabled"):
            for method, path in (
                ("GET", f"events/{identifier}"), ("GET", f"events/{identifier}/albums"),
                ("GET", f"events/{identifier}/invitations"), ("DELETE", f"albums/{album_id}"),
                ("DELETE", f"events/{identifier}"),
            ):
                assert (await api.request(method, f"{PREFIX}/{path}", headers=auth[name])).status_code == 404
        assert (await api.get(f"{PREFIX}/events/dokumentasi", headers=auth["client"])).status_code == 422
        with Session(engine) as db:
            db.add(Album(org_id=org_b, event_id=identifier, title="Foreign fixture"))
            with pytest.raises(IntegrityError):
                db.flush()
        assert (await api.delete(f"{PREFIX}/albums/{album_id}", headers=auth["admin_a"])).status_code == 204
        assert (await api.get(f"{PREFIX}/events/{identifier}/albums", headers=auth["admin_a"])).json()["items"] == []
        assert (await api.delete(f"{PREFIX}/events/{identifier}", headers=auth["admin_a"])).status_code == 204
        assert (await api.get(f"{PREFIX}/events/{identifier}", headers=auth["admin_a"])).status_code == 404


@pytest.mark.anyio
async def test_invitations_redeem_idempotently_and_enforce_expiry_and_revocation(database, identities):
    settings, engine, _ = database
    (org_a, _), tokens, admin_id = identities
    auth = {name: headers(settings, value) for name, value in tokens.items()}
    async with runtime(settings) as api:
        identifier = await event(api, auth["admin_a"], org_a, "undangan", publish=False)
        path = f"{PREFIX}/events/{identifier}"
        redeem = f"{PREFIX}/invitations/redeem"
        assert (await api.post(f"{path}/invitations", headers=auth["admin_a"], json={})).status_code == 409
        await api.patch(path, headers=auth["admin_a"], json={"status": "published"})
        assert (await api.post(f"{path}/invitations", headers=auth["admin_a"], json={"usage_limit": 101})).status_code == 422
        issued = await api.post(f"{path}/invitations", headers=auth["admin_a"], json={"usage_limit": 1})
        assert issued.status_code == 201, issued.text
        invite = issued.json()
        secret = {"token": invite["token"]}
        assert "token" not in (await api.get(f"{path}/invitations", headers=auth["admin_a"])).json()["items"][0]
        assert (await api.post(redeem, headers=headers(settings), json=secret)).status_code == 401
        results = await asyncio.gather(*[api.post(redeem, headers=auth[who], json=secret) for who in ("client", "other")])
        assert sorted(res.status_code for res in results) == [200, 404]
        granted, rejected = ("client", "other") if results[0].status_code == 200 else ("other", "client")
        assert (await api.post(redeem, headers=auth[granted], json=secret)).status_code == 200
        assert (await api.get(path, headers=auth[rejected])).status_code == 404
        assert (await api.get(path, headers=auth[granted])).status_code == 200
        assert (await api.get(f"{PREFIX}/events?scope=participant", headers=auth[granted])).json()["items"][0]["id"] == identifier
        assert (await api.get(f"{path}/albums", headers=auth[granted])).status_code == 200
        assert (await api.post(f"{path}/albums", headers=auth[granted], json={"title": "Unauthorized"})).status_code == 404
        assert (await api.patch(path, headers=auth[granted], json={"title": "Unauthorized"})).status_code == 404
        await api.patch(path, headers=auth["admin_a"], json={"status": "archived"})
        assert (await api.get(path, headers=auth[granted])).status_code == 404
        assert (await api.post(redeem, headers=auth[granted], json=secret)).status_code == 404
        await api.patch(path, headers=auth["admin_a"], json={"status": "published"})
        expired = (await api.post(f"{path}/invitations", headers=auth["admin_a"], json={})).json()
        with Session(engine) as db, db.begin():
            row = db.get(EventInvitation, expired["id"])
            row.created_at = now_utc() - timedelta(hours=2)
            row.expires_at = now_utc() - timedelta(hours=1)
            original = db.get(EventInvitation, invite["id"])
            assert original.token_hash == token_digest(invite["token"]) and original.used_count == 1
        assert (await api.post(redeem, headers=auth[rejected], json={"token": expired["token"]})).status_code == 404
        assert (await api.delete(f"{path}/invitations/{invite['id']}", headers=auth["admin_b"])).status_code == 404
        assert (await api.delete(f"{path}/invitations/{invite['id']}", headers=auth["admin_a"])).status_code == 204
        assert (await api.post(redeem, headers=auth[granted], json=secret)).status_code == 404
        assert (await api.get(path, headers=auth[granted])).status_code == 404
        with Session(engine) as db:
            audited = db.scalars(select(AuditLog).where(AuditLog.actor_id == admin_id)).all()
            assert {"event.created", "invitation.created", "invitation.revoked"} <= {record.action for record in audited}
            assert all(invite["token"] not in (record.reason or "") for record in audited)
        assert (await api.delete(path, headers=auth["admin_a"])).status_code == 204
        with Session(engine) as db:
            assert db.scalar(select(func.count()).select_from(GalleryAccess).where(GalleryAccess.event_id == identifier)) == 0
            assert db.scalar(select(func.count()).select_from(EventInvitation).where(EventInvitation.event_id == identifier)) == 0
