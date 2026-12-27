import json
import logging
from time import perf_counter
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.schemas.health import ErrorDetail, ErrorResponse
from app.security.auth_errors import AuthError
from app.services.readiness import DependencyUnavailable

logger = logging.getLogger("uvicorn.error")


def error_response(request: Request, status: int, code: str, message: str, headers=None):
    payload = ErrorResponse(
        error=ErrorDetail(code=code, message=message, request_id=request.state.request_id)
    )
    return JSONResponse(payload.model_dump(), status_code=status, headers=headers)


def configure_http(app: FastAPI) -> None:
    @app.middleware("http")
    async def track_request(request: Request, call_next):
        started = perf_counter()
        request.state.request_id = uuid4().hex
        failure = None
        try:
            response = await call_next(request)
        except Exception as exception:
            failure = type(exception).__name__
            response = error_response(request, 500, "internal_error", "Request failed")
        response.headers["X-Request-ID"] = request.state.request_id
        private_paths = ("/api/v1/auth", "/api/v1/events", "/api/v1/albums", "/api/v1/invitations",
                         "/api/v1/photos", "/api/v1/uploads", "/api/v1/indexing", "/api/v1/drive",
                         "/api/v1/downloads")
        if any(request.url.path == path or request.url.path.startswith(path + "/") for path in private_paths):
            response.headers["Cache-Control"] = "no-store"
            response.headers["Referrer-Policy"] = "no-referrer"
        logger.log(
            logging.ERROR if response.status_code >= 500 else logging.INFO,
            json.dumps({
                "event": "http_request",
                "request_id": request.state.request_id,
                "status": response.status_code,
                "duration_ms": round((perf_counter() - started) * 1000, 2),
                "exception_type": failure,
            }),
        )
        return response

    @app.exception_handler(AuthError)
    async def auth_error(request: Request, exception: AuthError):
        return error_response(request, exception.status, exception.code, exception.message, exception.headers)

    @app.exception_handler(DependencyUnavailable)
    async def unavailable(request: Request, _exception):
        return error_response(request, 503, "dependency_unavailable", "Service unavailable")

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, _exception):
        return error_response(request, 422, "invalid_request", "Request validation failed")

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exception: HTTPException):
        code, message = {
            404: ("not_found", "Resource not found"),
            405: ("method_not_allowed", "Method not allowed"),
        }.get(exception.status_code, ("http_error", "Request failed"))
        return error_response(request, exception.status_code, code, message, exception.headers)
