from secrets import token_urlsafe

import httpx
import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        app_env="test",
        postgres_host="127.0.0.1",
        postgres_port=1,
        postgres_user="pijar_test",
        postgres_db="pijar_phase01_test",
        postgres_password=token_urlsafe(24),
        redis_password=token_urlsafe(24),
        s3_bucket="pijar-test-fixture",
        s3_access_key="fixture",
        s3_secret_key=token_urlsafe(24),
    )


def test_invalid_configuration_hides_input(test_settings):
    values = test_settings.model_dump()
    values["postgres_password"] = token_urlsafe(4)
    values["web_base_url"] = "http://localhost:3100/path"
    with pytest.raises(ValidationError) as error:
        Settings.model_validate(values)
    assert {entry["loc"] for entry in error.value.errors()} == {
        ("postgres_password",),
        ("web_base_url",),
    }
    assert values["postgres_password"] not in str(error.value)


async def test_health_distinguishes_live_from_ready(test_settings):
    app = create_app(test_settings)
    transport = httpx.ASGITransport(app=app)
    async with app.router.lifespan_context(app), httpx.AsyncClient(
        transport=transport, base_url="http://test"
    ) as client:
        live = await client.get("/health/live", headers={"X-Request-ID": "untrusted"})
        assert live.status_code == 200
        assert live.json() == {"status": "ok"}
        assert len(live.headers["X-Request-ID"]) == 32
        for path in ("/health/ready", "/api/v1/health"):
            response = await client.get(path)
            assert response.status_code == 503
            assert response.json() == {"error": {
                "code": "dependency_unavailable",
                "message": "Service unavailable",
                "request_id": response.headers["X-Request-ID"],
            }}


async def test_error_envelope_and_cors(test_settings):
    app = create_app(test_settings)

    @app.get("/fixture/validate")
    def validation_fixture(number: int):
        return number

    @app.get("/fixture/failure")
    def failure_fixture():
        raise RuntimeError("fixture detail must not be returned")

    transport = httpx.ASGITransport(app=app)
    async with app.router.lifespan_context(app), httpx.AsyncClient(
        transport=transport, base_url="http://test"
    ) as client:
        for path, status, code in (
            ("/missing", 404, "not_found"),
            ("/fixture/validate?number=test-fixture", 422, "invalid_request"),
            ("/fixture/failure", 500, "internal_error"),
        ):
            response = await client.get(path)
            assert response.status_code == status
            assert response.json()["error"]["code"] == code
            assert "fixture" not in response.text
        allowed = await client.get("/health/live", headers={"Origin": test_settings.web_base_url})
        assert allowed.headers["Access-Control-Allow-Origin"] == test_settings.web_base_url
        denied = await client.get("/health/live", headers={"Origin": "http://unexpected.test"})
        assert "Access-Control-Allow-Origin" not in denied.headers
        schema = (await client.get("/api/v1/openapi.json")).json()
        assert "/api/v1/health" in schema["paths"]
