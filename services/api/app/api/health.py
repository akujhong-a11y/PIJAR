from fastapi import APIRouter, Request

from app.schemas.health import ErrorResponse, HealthResponse
from app.services.readiness import verify_readiness

health = APIRouter(tags=["health"])
api_v1 = APIRouter(prefix="/api/v1", tags=["health"])


@health.get("/health/live")
def liveness() -> HealthResponse:
    return HealthResponse()


@health.get("/health/ready", responses={503: {"model": ErrorResponse}})
def readiness(request: Request) -> HealthResponse:
    state = request.app.state
    verify_readiness(state.engine, state.redis, state.storage)
    return HealthResponse()


@api_v1.get("/health", responses={503: {"model": ErrorResponse}})
def versioned_health(request: Request) -> HealthResponse:
    return readiness(request)
