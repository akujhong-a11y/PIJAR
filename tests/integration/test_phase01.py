import os
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
from alembic import command
from alembic.config import Config
from botocore.exceptions import ClientError
from redis import Redis
from sqlalchemy import text

from app.core.config import DatabaseSettings, Settings
from app.core.database import make_engine
from app.services.storage import ObjectStorage, make_s3_client

pytestmark = pytest.mark.skipif(os.environ.get("APP_ENV") != "test", reason="Run in phase01-tests")


def test_actual_health_endpoints_and_db_role():
    for path in ("/health/live", "/health/ready", "/api/v1/health"):
        response = httpx.get(f"http://api:8000{path}", timeout=8)
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
        assert len(response.headers["x-request-id"]) == 32
    engine = make_engine(Settings())
    try:
        with engine.connect() as connection:
            assert connection.scalar(text("SELECT '[1,2,3]'::vector::text")) == "[1,2,3]"
            assert connection.scalar(text("SELECT rolsuper FROM pg_roles WHERE rolname = current_user")) is False
    finally:
        engine.dispose()


def test_reversible_migration_on_disposable_database(monkeypatch):
    monkeypatch.setenv("POSTGRES_HOST", "postgres-test")
    monkeypatch.setenv("POSTGRES_DB", "pijar_phase01_test")
    monkeypatch.setenv("POSTGRES_USER", os.environ["PIJAR_TEST_POSTGRES_USER"])
    monkeypatch.setenv("POSTGRES_PASSWORD", os.environ["PIJAR_TEST_POSTGRES_PASSWORD"])
    engine = make_engine(DatabaseSettings())
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    try:
        with engine.connect() as connection:
            assert connection.scalar(text("SELECT current_database()")) == "pijar_phase01_test"
        vector_exists = text("SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')")
        command.upgrade(config, "head")
        with engine.connect() as connection:
            assert connection.scalar(vector_exists) is True
        command.downgrade(config, "base")
        with engine.connect() as connection:
            assert connection.scalar(vector_exists) is False
        command.upgrade(config, "head")
        with engine.connect() as connection:
            assert connection.scalar(vector_exists) is True
    finally:
        engine.dispose()


def test_redis_queue_executes_task_in_worker():
    from worker.celery_app import celery_app

    with Redis.from_url(Settings().redis_url(0), socket_timeout=2) as redis:
        assert redis.ping() is True
    replies = celery_app.control.inspect(timeout=3).ping()
    assert replies and replies["pijar-worker@localhost"]["ok"] == "pong"
    assert celery_app.conf.task_always_eager is False
    result = celery_app.send_task("pijar.diagnostics.worker_probe")
    try:
        assert result.get(timeout=15) == {"status": "completed", "source": "celery-worker"}
        assert result.successful()
    finally:
        result.forget()


def test_private_storage_lifecycle_and_anonymous_denial():
    settings = Settings()
    storage = ObjectStorage(settings)
    anonymous = make_s3_client(settings, signed=False)
    key = f"phase01-tests/{uuid4()}.txt"
    content = b"PIJAR synthetic storage fixture"
    try:
        storage.check()
        storage.upload(key, content)
        assert storage.read(key) == content
        for action in (
            lambda: anonymous.list_objects_v2(Bucket=settings.s3_bucket),
            lambda: anonymous.get_object(Bucket=settings.s3_bucket, Key=key),
        ):
            with pytest.raises(ClientError) as denied:
                action()
            assert denied.value.response["ResponseMetadata"]["HTTPStatusCode"] == 403
        storage.delete(key)
        with pytest.raises(ClientError) as missing:
            storage.read(key)
        assert missing.value.response["ResponseMetadata"]["HTTPStatusCode"] == 404
    finally:
        try:
            storage.delete(key)
        finally:
            anonymous.close()
            storage.close()
