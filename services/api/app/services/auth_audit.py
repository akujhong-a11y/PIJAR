from uuid import UUID

from sqlalchemy.orm import Session

from app.models.identity import AuditLog


def audit(db: Session, action: str, outcome: str, *, actor_id: UUID | None = None,
          subject_id: UUID | None = None, org_id: UUID | None = None,
          reason: str | None = None, request_id: str | None = None) -> None:
    db.add(AuditLog(action=action, outcome=outcome, actor_id=actor_id, subject_id=subject_id,
                    org_id=org_id, reason=reason, request_id=request_id))
