import re
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe

from fastapi import Request, Response
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.identity import User, WebSession
from app.services.auth_audit import audit


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def cookie_name(settings: Settings, purpose: str) -> str:
    return f"{'__Host-' if settings.secure_cookie else ''}pijar_{purpose}"


def token_digest(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def get_cookie(request: Request, purpose: str) -> str | None:
    cookie = request.cookies.get(cookie_name(request.app.state.settings, purpose), "")
    return cookie if re.fullmatch(r"[A-Za-z0-9_-]{43}", cookie) else None


def set_cookie(response: Response, settings: Settings, purpose: str, token: str, seconds: int) -> None:
    response.set_cookie(cookie_name(settings, purpose), token, max_age=seconds, path="/",
                        httponly=True, secure=settings.secure_cookie, samesite="lax")


def remove_cookie(response: Response, settings: Settings, purpose: str) -> None:
    response.delete_cookie(cookie_name(settings, purpose), path="/", httponly=True,
                           secure=settings.secure_cookie, samesite="lax")


def find_session(db: Session, token: str) -> tuple[WebSession, User] | None:
    row = db.execute(select(WebSession, User).join(User).where(
        WebSession.token_digest == token_digest(token), WebSession.revoked_at.is_(None),
        WebSession.expires_at > now_utc(), User.status == "active",
    )).one_or_none()
    return (row[0], row[1]) if row else None


def create_session(db: Session, user: User, previous: str | None, seconds: int,
                   request_id: str | None = None) -> tuple[str, WebSession]:
    now = now_utc()
    if previous:
        rotated = db.execute(update(WebSession).where(
            WebSession.token_digest == token_digest(previous), WebSession.revoked_at.is_(None)
        ).values(revoked_at=now))
        if rotated.rowcount:
            audit(db, "session.revoked", "success", actor_id=user.id, reason="login_rotation", request_id=request_id)
    token = token_urlsafe(32)
    session = WebSession(user_id=user.id, token_digest=token_digest(token), created_at=now,
                         expires_at=now + timedelta(seconds=seconds))
    db.add(session)
    return token, session
