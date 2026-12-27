from datetime import timedelta
from hashlib import sha256
from hmac import compare_digest
from secrets import token_urlsafe
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.models.identity import User, WebSession
from app.schemas.auth import AccountUpdate, MembershipUpdate, OrganizationGrant, Portal, Profile
from app.schemas.health import ErrorResponse
from app.security.auth_errors import AuthError
from app.security.google_oidc import InvalidIdentity
from app.security.permissions import Current, DB, Grant, Principal, deny, load_principal, require_platform
from app.security.web_session import create_session, get_cookie, now_utc, remove_cookie, set_cookie, token_digest
from app.services.auth_audit import audit
from app.services.identity import LoginRejected, resolve_google_account
from app.services.membership import MembershipNotFound, set_membership

router = APIRouter(prefix="/api/v1/auth", tags=["auth"], responses={
    401: {"model": ErrorResponse}, 403: {"model": ErrorResponse},
})
DESTINATIONS = {"/profile", "/client", "/admin", "/superadmin", "/invite"}
PORTALS: tuple[Portal, ...] = ("client", "admin", "superadmin")
FLOW_SECONDS = 600


class Flow(BaseModel):
    nonce: str
    verifier: str
    destination: str | None = None


def require_origin(request: Request) -> None:
    if request.headers.getlist("origin") != [request.app.state.settings.web_base_url]:
        raise AuthError(403, "csrf_rejected", "Request origin denied")


def rate_limit(request: Request, action: str) -> None:
    peer = request.client.host if request.client else "unknown"
    key = f"pijar:auth:rate:{action}:{sha256(peer.encode()).hexdigest()}"
    with request.app.state.redis.pipeline() as pipeline:
        count, _ = pipeline.incr(key).expire(key, 60, nx=True).execute()
    if count > request.app.state.settings.auth_rate_limit:
        raise AuthError(429, "rate_limited", "Try again shortly", {"Retry-After": "60"})


def login_failed(request: Request, db: DB, reason: str) -> None:
    audit(db, "login.failure", "failure", reason=reason, request_id=request.state.request_id)
    db.commit()


def check_login_rate(request: Request, db: DB, action: str) -> None:
    try:
        rate_limit(request, action)
    except AuthError:
        login_failed(request, db, "rate_limited")
        raise


@router.get("/config")
def auth_config(request: Request) -> dict[str, str | bool]:
    return {"google_enabled": request.app.state.oidc is not None,
            "web_origin": request.app.state.settings.web_base_url}


@router.get("/google", response_class=RedirectResponse, status_code=303)
def google_start(request: Request, db: DB, next: str | None = None) -> RedirectResponse:
    check_login_rate(request, db, "start")
    provider = request.app.state.oidc
    if provider is None:
        login_failed(request, db, "provider_unconfigured")
        raise AuthError(503, "google_unavailable", "Google sign-in is unavailable")
    state = token_urlsafe(32)
    flow = Flow(nonce=token_urlsafe(32), verifier=token_urlsafe(48),
                destination=next if next in DESTINATIONS else None)
    request.app.state.redis.set(f"pijar:auth:flow:{token_digest(state)}", flow.model_dump_json(), ex=FLOW_SECONDS)
    response = RedirectResponse(provider.authorization_url(state, flow.nonce, flow.verifier), status_code=303)
    set_cookie(response, request.app.state.settings, "flow", state, FLOW_SECONDS)
    return response


def login_destination(principal: Principal, requested: str | None = None) -> str:
    destinations = [
        f"/{portal}" for portal in ("superadmin", "admin", "client") if principal.can_open(portal)
    ]
    if "profile:read" in principal.permissions:
        destinations.append("/profile")
    if requested == "/invite":
        return requested
    if requested is not None and requested in destinations:
        return requested
    return destinations[0] if destinations else "/access-denied"


@router.get("/google/callback", response_class=RedirectResponse, status_code=303)
def google_callback(request: Request, db: DB, state: str = "", code: str = "", error: str = "") -> RedirectResponse:
    check_login_rate(request, db, "callback")
    settings = request.app.state.settings
    provider = request.app.state.oidc
    browser_state = get_cookie(request, "flow")

    def failed(reason: str, *, clear_flow: bool = False, retry: bool = False) -> RedirectResponse:
        login_failed(request, db, reason)
        response = RedirectResponse("/login?error=restart" if retry else "/login?error=google", status_code=303)
        if clear_flow:
            remove_cookie(response, settings, "flow")
        return response

    if provider is None:
        return failed("provider_unconfigured")
    if not browser_state:
        return failed("missing_flow_cookie", retry=True)
    if not compare_digest(browser_state.encode(), state.encode()):
        return failed("state_mismatch", retry=True)
    stored = request.app.state.redis.getdel(f"pijar:auth:flow:{token_digest(state)}")
    if not stored:
        return failed("flow_expired_or_consumed", clear_flow=True, retry=True)
    if error or not 0 < len(code) <= 4096:
        return failed("invalid_callback", clear_flow=True)
    flow = Flow.model_validate_json(stored)
    try:
        identity = provider.authenticate(code, flow.verifier, flow.nonce)
    except InvalidIdentity as rejection:
        return failed(str(rejection), clear_flow=True)

    previous = get_cookie(request, "session")
    try:
        # A simultaneous first login can win the provider-subject unique constraint.
        # Re-read once after rollback so that the winner's account remains authoritative.
        for attempt in range(2):
            try:
                account = resolve_google_account(db, identity)
                token, session = create_session(
                    db, account, previous, settings.auth_session_seconds, request.state.request_id
                )
                destination = login_destination(load_principal(db, session, account), flow.destination)
                audit(db, "login.success", "success", actor_id=account.id, request_id=request.state.request_id)
                db.commit()
                break
            except IntegrityError:
                db.rollback()
                if attempt:
                    raise LoginRejected("identity_collision") from None
    except LoginRejected as rejection:
        db.rollback()
        return failed(str(rejection), clear_flow=True)

    response = RedirectResponse(destination, status_code=303)
    remove_cookie(response, settings, "flow")
    set_cookie(response, settings, "session", token, settings.auth_session_seconds)
    return response


def organization_view(grant: Grant) -> OrganizationGrant:
    org = grant.organization
    return OrganizationGrant(id=org.id, name=org.name, slug=org.slug, role=grant.role)


def profile(principal: Current) -> Profile:
    user = principal.user
    return Profile(id=user.id, email=user.email, display_name=user.display_name, role=user.role_code,
                   expires_at=principal.session.expires_at,
                   permissions=sorted(principal.permissions),
                   portals=[name for name in PORTALS if principal.can_open(name)],
                   organizations=[organization_view(grant) for grant in principal.organizations.values()])


@router.get("/me")
def me(request: Request, db: DB, principal: Current) -> Profile:
    if "profile:read" not in principal.permissions:
        deny(request, db, principal, "profile:read")
    return profile(principal)


@router.get("/navigation")
def navigation(principal: Current) -> dict[str, str]:
    return {"home": login_destination(principal)}


@router.get("/portals/{portal}")
def portal_access(portal: Portal, request: Request, db: DB, principal: Current) -> Profile:
    if not principal.can_open(portal):
        deny(request, db, principal, f"portal:{portal}")
    return profile(principal)


@router.get("/organizations/{org_id}")
def organization_access(org_id: UUID, request: Request, db: DB, principal: Current) -> OrganizationGrant:
    grant = principal.organizations.get(org_id)
    if grant is None or "organization:read" not in grant.permissions:
        deny(request, db, principal, "organization:read")
    return organization_view(grant)


def end_session(request: Request, db: DB, principal: Current, *, all_sessions: bool) -> Response:
    rate_limit(request, "session_write")
    criteria = (WebSession.user_id == principal.user.id if all_sessions else WebSession.id == principal.session.id)
    db.execute(update(WebSession).where(criteria, WebSession.revoked_at.is_(None)).values(revoked_at=now_utc()))
    audit(db, "session.revoked" if all_sessions else "logout", "success", actor_id=principal.user.id,
          request_id=request.state.request_id)
    db.commit()
    response = Response(status_code=204)
    remove_cookie(response, request.app.state.settings, "session")
    return response


@router.post("/logout", status_code=204, dependencies=[Depends(require_origin)])
def logout(request: Request, db: DB, principal: Current) -> Response:
    return end_session(request, db, principal, all_sessions=False)


@router.post("/sessions/revoke", status_code=204, dependencies=[Depends(require_origin)])
def revoke_sessions(request: Request, db: DB, principal: Current) -> Response:
    return end_session(request, db, principal, all_sessions=True)


@router.put("/organizations/{org_id}/members/{user_id}", status_code=204, dependencies=[Depends(require_origin)])
def update_membership(org_id: UUID, user_id: UUID, body: MembershipUpdate,
                      request: Request, db: DB, principal: Current) -> Response:
    require_platform(request, db, principal, "platform:roles:manage")
    try:
        set_membership(db, org_id, user_id, body.role, body.status, actor_id=principal.user.id,
                       request_id=request.state.request_id)
    except MembershipNotFound:
        raise AuthError(404, "not_found", "Resource not found") from None
    db.commit()
    return Response(status_code=204)


@router.patch("/accounts/{user_id}/status", status_code=204, dependencies=[Depends(require_origin)])
def update_account_status(user_id: UUID, body: AccountUpdate, request: Request, db: DB,
                          principal: Current) -> Response:
    require_platform(request, db, principal, "platform:accounts:manage")
    target = db.scalar(select(User).where(User.id == user_id).with_for_update())
    if not target:
        raise AuthError(404, "not_found", "Resource not found")
    if target.role_code == "SUPERADMIN":
        deny(request, db, principal, "protected_system_account")
    if target.status != body.status:
        target.status = body.status
        audit(db, "account.status_changed", "success", actor_id=principal.user.id, subject_id=user_id,
              reason=body.status, request_id=request.state.request_id)
        if body.status == "disabled":
            db.execute(update(WebSession).where(WebSession.user_id == user_id, WebSession.revoked_at.is_(None))
                       .values(revoked_at=now_utc()))
            audit(db, "session.revoked", "success", actor_id=principal.user.id, subject_id=user_id,
                  reason="account_disabled", request_id=request.state.request_id)
        db.commit()
    return Response(status_code=204)
