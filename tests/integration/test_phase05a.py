"""Index only generated colors using the disposable database and explicit test binding."""

from contextlib import asynccontextmanager
from dataclasses import replace
import os
from uuid import UUID

import httpx
import pytest
from alembic import command
from alembic.script import ScriptDirectory
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.indexing.consent import POLICY_VERSION
from app.indexing.registry import Binding
from app.indexing.worker import Result, claim, finish, run_indexing
from app.main import create_app
from integration.indexing_fixtures import SyntheticDetector, SyntheticEmbedder, synthetic_release
from integration.test_phase03 import anyio_backend, database, identities, migrate, runtime
from integration.test_phase04 import album_fixture, drain, png, submit

pytestmark = pytest.mark.skipif(
    os.environ.get("POSTGRES_HOST") != "postgres-auth-test",
    reason="Requires the disposable auth database",
)
PREFIX = "/api/v1"


@pytest.fixture
def make_binding():
    def factory(version="1", dimension=3):
        return Binding(synthetic_release(version, dimension), SyntheticDetector(), SyntheticEmbedder((1,) * dimension))

    return factory


@asynccontextmanager
async def fixture_browser(settings, binding):
    app = create_app(settings, indexing_fixture=binding)
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url=settings.web_base_url) as api:
            yield api, app.state


async def add_photo(api, settings, identities):
    users, event_id, outside, album = await album_fixture(api, settings, identities)
    admin = users["admin_a"]
    response = await submit(api, album, admin, [("generated.png", png("green"), "image/png")], visible=True)
    assert response.status_code == 202
    drain(settings)
    photos = await api.get(f"{PREFIX}/albums/{album}/photos", params={"scope": "managed"}, headers=admin)
    identifier = photos.json()["items"][0]["id"]
    invite = await api.post(f"{PREFIX}/events/{event_id}/invitations", headers=admin, json={"usage_limit": 2})
    for subject in ("client", "other"):
        response = await api.post(f"{PREFIX}/invitations/redeem", headers=users[subject], json={"token": invite.json()["token"]})
        assert response.status_code == 200
    return users, identifier, invite.json()["id"], event_id, outside


def consent_body(x=0):
    return {"policy_version": POLICY_VERSION, "confirmed_own_face": True, "x": x, "y": 0, "w": 5000, "h": 10000}


def test_indexing_downgrade_preserves_photo_schema(database):
    _, engine, config = database
    migrate(config, "0004_photo_ingestion", command.downgrade)
    try:
        with engine.connect() as db:
            assert db.scalar(text("SELECT to_regclass('face_embeddings') IS NULL"))
            assert db.scalar(text("SELECT to_regclass('photos') IS NOT NULL"))
            assert db.scalar(text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')"))
    finally:
        migrate(config, "head")
    with engine.connect() as db:
        assert db.scalar(text("SELECT version_num FROM alembic_version")) == ScriptDirectory.from_config(config).get_current_head()
        assert db.scalar(text("SELECT to_regclass('face_embeddings') IS NOT NULL"))


@pytest.mark.anyio
async def test_fail_closed_without_model(database, identities, make_binding):
    settings, _, _ = database
    with pytest.raises(ValueError, match="restricted"):
        create_app(settings.model_copy(update={"app_env": "development"}), indexing_fixture=make_binding())
    async with runtime(settings) as api:
        users, photo, _, _, _ = await add_photo(api, settings, identities)
        endpoint = f"{PREFIX}/indexing/photos/{photo}"
        result = await api.get(endpoint, headers=users["admin_a"])
        assert result.json() == {"available": False, "eligible_consents": 0, "policy_version": POLICY_VERSION, "jobs": []}
        assert (await api.post(endpoint + "/jobs", headers=users["admin_a"])).status_code == 503
        assert (await api.post(endpoint + "/consents", headers=users["client"], json=consent_body())).status_code == 503
        assert (await api.get(endpoint, headers=users["admin_b"])).status_code == 404
        assert (await api.get(endpoint)).status_code == 401


@pytest.mark.anyio
async def test_consented_worker_lifecycle_and_scope(database, identities, make_binding):
    settings, owner_db, _ = database
    one = make_binding()
    two = make_binding("2", dimension=5)
    three = make_binding("3")
    async with fixture_browser(settings, one) as (api, state):
        users, photo, invitation, event_id, outside = await add_photo(api, settings, identities)
        admin, client, other = (users[key] for key in ("admin_a", "client", "other"))
        root = f"{PREFIX}/indexing"
        endpoint = f"{root}/photos/{photo}"
        assert (await api.get(endpoint, headers=client)).status_code == 404
        for outsider in ("admin_b", "owner", "disabled"):
            assert (await api.post(endpoint + "/jobs", headers=users[outsider])).status_code == 404
        assert (await api.post(endpoint + "/jobs", headers=admin)).status_code == 409
        assert (await api.post(endpoint + "/consents", headers=client | {"Origin": "https://invalid.test"}, json=consent_body())).status_code == 403
        assert (await api.post(endpoint + "/consents", headers=client, json=consent_body(6000))).status_code == 422
        first = (await api.post(endpoint + "/consents", headers=client, json=consent_body())).json()["id"]
        assert (await api.post(endpoint + "/consents", headers=client, json=consent_body())).json()["id"] == first
        consent_a = f"{root}/consents/{first}"
        assert (await api.post(consent_a + "/approve", headers=users["admin_b"])).status_code == 404
        assert (await api.delete(consent_a, headers=other)).status_code == 404
        assert (await api.post(endpoint + "/jobs", headers=admin)).status_code == 409
        assert (await api.post(consent_a + "/approve", headers=admin)).status_code == 200
        pending = await api.post(endpoint + "/consents", headers=other, json=consent_body(1000))
        overlapping = f"{root}/consents/{pending.json()['id']}"
        assert (await api.post(overlapping + "/approve", headers=admin)).status_code == 409
        assert (await api.delete(overlapping, headers=other)).status_code == 204
        second = (await api.post(endpoint + "/consents", headers=other, json=consent_body(5000))).json()["id"]
        consent_b = f"{root}/consents/{second}"
        assert (await api.post(consent_b + "/approve", headers=admin)).status_code == 200
        listed = await api.get(endpoint + "/consents", headers=other)
        assert [item["id"] for item in listed.json()] == [second]
        jobs = await api.post(endpoint + "/jobs", headers=admin)
        assert jobs.status_code == 202 and len(jobs.json()) == 2
        assert (await api.post(endpoint + "/jobs", headers=admin)).json() == jobs.json()
        with state.engine.connect() as db:
            assert db.scalar(text("SELECT NOT has_table_privilege(current_user, 'face_embeddings', 'SELECT')"))

        class TemporarilyUnavailable:
            def detect(self, crop):
                raise RuntimeError("synthetic provider failure")

        run_indexing(state.engine, state.storage, replace(one, detector=TemporarilyUnavailable()))
        status = (await api.get(endpoint, headers=admin)).json()
        failed = next(item for item in status["jobs"] if item["state"] == "failed")
        assert failed["retryable"] and failed["failure"] == "provider_failed"
        retry = f"{root}/jobs/{failed['id']}/retry"
        assert (await api.post(retry, headers=users["admin_b"])).status_code == 404
        assert (await api.post(retry, headers=admin)).status_code == 202
        for _ in range(3):
            run_indexing(state.engine, state.storage, one)
        status = (await api.get(endpoint, headers=admin)).json()
        assert {item["state"] for item in status["jobs"]} == {"succeeded"}
        assert sorted(item["attempts"] for item in status["jobs"]) == [1, 2]
        assert status["eligible_consents"] == 2
        scope = {"event": UUID(event_id), "outside": UUID(outside)}
        with owner_db.connect() as db:
            assert db.execute(text("SELECT vector_dims(embedding), count(*) FROM face_embeddings WHERE event_id=:event GROUP BY 1"), scope).all() == [(3, 2)]
            assert db.scalar(text("SELECT count(*) FROM face_embeddings WHERE event_id=:outside"), scope) == 0

        state.indexing_binding = two
        assert len((await api.post(endpoint + "/jobs", headers=admin)).json()) == 2
        for _ in range(2):
            run_indexing(state.engine, state.storage, two)
        with owner_db.connect() as db:
            assert db.execute(text("SELECT model_version, vector_dims(embedding), count(*) FROM face_embeddings "
                                   "WHERE event_id=:event GROUP BY 1, 2 ORDER BY 1"), scope).all() == [("1", 3, 2), ("2", 5, 2)]
        state.indexing_binding = three
        assert len((await api.post(endpoint + "/jobs", headers=admin)).json()) == 2
        run_indexing(state.engine, state.storage)
        assert "blocked" in {j["state"] for j in (await api.get(endpoint, headers=admin)).json()["jobs"]}
        with Session(state.engine) as db, db.begin():
            inflight = claim(db, three)
        assert inflight is not None
        retiring = consent_a if inflight.consent_id == UUID(first) else consent_b
        subject = client if retiring == consent_a else other
        assert (await api.delete(retiring, headers=subject)).status_code == 204
        with Session(state.engine) as db, db.begin():
            finish(db, inflight, Result("succeeded", vector=[1, 0, 0]))
        with owner_db.connect() as db:
            assert db.scalar(text("SELECT count(*) FROM face_embeddings WHERE event_id=:event"), scope) == 2
        assert (await api.delete(f"{PREFIX}/events/{event_id}/invitations/{invitation}", headers=admin)).status_code == 204
        run_indexing(state.engine, state.storage, three)
        with owner_db.connect() as db:
            assert db.scalar(text("SELECT count(*) FROM face_embeddings WHERE event_id=:event"), scope) == 0
            assert db.scalar(text("SELECT count(*) FROM photo_faces WHERE event_id=:event"), scope) == 0
            assert set(db.scalars(text("SELECT state FROM indexing_jobs WHERE event_id=:event"), scope)) == {"cancelled"}
            assert db.scalar(text("SELECT count(*) FROM consent_records WHERE event_id=:event "
                                  "AND (revoked_at IS NULL OR num_nonnulls(x,y,w,h) <> 0)"), scope) == 0
            actions = set(db.scalars(text("SELECT action FROM audit_logs WHERE action LIKE 'indexing.%'")))
            assert {"indexing.queued", "indexing.finished", "indexing.consent_revoked", "indexing.consent_expired"} <= actions


@pytest.mark.anyio
async def test_expired_consent_cannot_process_and_is_scrubbed(database, identities, make_binding):
    settings, owner_db, _ = database
    binding = make_binding()
    async with fixture_browser(settings, binding) as (api, state):
        users, photo, _, _, _ = await add_photo(api, settings, identities)
        endpoint = f"{PREFIX}/indexing/photos/{photo}"
        created = await api.post(endpoint + "/consents", headers=users["client"], json=consent_body())
        identifier = created.json()["id"]
        assert (await api.post(f"{PREFIX}/indexing/consents/{identifier}/approve", headers=users["admin_a"])).status_code == 200
        assert (await api.post(endpoint + "/jobs", headers=users["admin_a"])).status_code == 202
        args = {"id": UUID(identifier)}
        with owner_db.begin() as db:
            db.execute(text("UPDATE consent_records SET granted_at = now() - interval '31 days', "
                            "expires_at = now() - interval '1 day' WHERE id=:id"), args)
        assert (await api.get(endpoint + "/consents", headers=users["client"])).json() == []
        run_indexing(state.engine, state.storage, binding)
        with owner_db.connect() as db:
            assert db.execute(text("SELECT revoked_at IS NOT NULL, num_nonnulls(x,y,w,h) "
                                   "FROM consent_records WHERE id=:id"), args).one() == (True, 0)
            assert db.scalar(text("SELECT state FROM indexing_jobs WHERE consent_id=:id"), args) == "cancelled"
            assert db.scalar(text("SELECT count(*) FROM photo_faces WHERE consent_id=:id"), args) == 0
