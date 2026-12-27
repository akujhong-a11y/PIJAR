from contextlib import asynccontextmanager

from fastapi import FastAPI
from httpx import BaseTransport
from fastapi.middleware.cors import CORSMiddleware
from redis import Redis
from redis.backoff import NoBackoff
from redis.retry import Retry

from app.api.auth import router as auth
from app.api.catalog import router as catalog
from app.api.downloads import router as downloads
from app.api.drive import router as drive
from app.api.health import api_v1, health
from app.api.indexing import router as indexing
from app.api.photos import router as photos
from app.core.config import Settings
from app.core.database import make_engine
from app.core.http import configure_http
from app.indexing.registry import Binding
from app.security.google_oidc import GoogleOIDC
from app.services.drive_google import GoogleDrive
from app.services.storage import ObjectStorage


def create_app(
    settings: Settings | None = None, *, oidc: GoogleOIDC | None = None,
    indexing_fixture: Binding | None = None, drive_transport: BaseTransport | None = None,
) -> FastAPI:
    settings = settings if settings is not None else Settings()
    if indexing_fixture is not None and settings.app_env != "test":
        raise ValueError("Indexing fixtures are restricted to the test runtime")
    if drive_transport is not None and settings.app_env != "test":
        raise ValueError("Drive transport fixtures are restricted to the test runtime")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = settings
        app.state.indexing_binding = indexing_fixture
        app.state.oidc = oidc if oidc is not None else (GoogleOIDC(settings) if settings.google_enabled else None)
        app.state.engine = make_engine(settings)
        app.state.redis = Redis.from_url(
            settings.redis_url(0),
            socket_connect_timeout=2,
            socket_timeout=2,
            retry=Retry(NoBackoff(), 0),
        )
        app.state.storage = ObjectStorage(settings)
        app.state.drive = GoogleDrive(settings, transport=drive_transport)
        try:
            yield
        finally:
            if app.state.oidc is not None:
                app.state.oidc.close()
            app.state.storage.close()
            app.state.drive.close()
            app.state.redis.close()
            app.state.engine.dispose()

    app = FastAPI(
        title="PIJAR API",
        version="0.1.0",
        lifespan=lifespan,
        openapi_url="/api/v1/openapi.json",
        docs_url="/api/v1/docs",
        redoc_url=None,
    )
    configure_http(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.web_base_url],
        allow_methods=["GET"],
        expose_headers=["X-Request-ID"],
    )
    app.include_router(health)
    app.include_router(api_v1)
    app.include_router(auth)
    app.include_router(catalog)
    app.include_router(photos)
    app.include_router(downloads)
    app.include_router(indexing)
    app.include_router(drive)
    return app
