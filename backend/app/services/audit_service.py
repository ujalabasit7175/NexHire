"""Append-only audit trail. Always call inside the same transaction as the change it records."""
import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy.orm import Session

from app.models.audit import AuditLog
from app.models.user import User


@dataclass(frozen=True)
class Actor:
    type: str  # USER | AGENT | SYSTEM
    user_id: uuid.UUID | None = None
    name: str | None = None

    @staticmethod
    def user(u: User) -> "Actor":
        return Actor("USER", u.id, u.full_name)

    @staticmethod
    def agent(name: str) -> "Actor":
        return Actor("AGENT", None, name)

    @staticmethod
    def system() -> "Actor":
        return Actor("SYSTEM", None, "system")


def write_audit(db: Session, *, actor: Actor, action: str, application_id: uuid.UUID | None = None,
                job_id: uuid.UUID | None = None, previous_status: str | None = None,
                new_status: str | None = None, comments: str | None = None,
                details: dict[str, Any] | None = None) -> None:
    db.add(AuditLog(application_id=application_id, job_id=job_id, actor_type=actor.type,
                    actor_user_id=actor.user_id, actor_name=actor.name, action=action,
                    previous_status=previous_status, new_status=new_status, comments=comments,
                    details=details or {}))
