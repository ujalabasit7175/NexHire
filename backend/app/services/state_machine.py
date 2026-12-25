"""Single place where application status changes are validated and audited."""
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.services.audit_service import Actor, write_audit


class InvalidTransition(Exception):
    pass


ALLOWED: dict[str, set[str]] = {
    "RESUME_RECEIVED": {"SCORED_HR_REVIEW", "NEEDS_MANUAL_REVIEW", "REJECTED", "WITHDRAWN"},
    "NEEDS_MANUAL_REVIEW": {"RESUME_RECEIVED", "REJECTED", "CLOSED", "WITHDRAWN"},
    "SCORED_HR_REVIEW": {"APPROVED_FOR_SCREENING", "REJECTED", "CLOSED", "WITHDRAWN"},
    "APPROVED_FOR_SCREENING": {"SCREENING_PENDING", "REJECTED", "CLOSED", "WITHDRAWN"},
    "SCREENING_PENDING": {"SCREENING_COMPLETED_HR_REVIEW", "APPROVED_FOR_SCREENING", "REJECTED", "CLOSED", "WITHDRAWN"},
    "SCREENING_COMPLETED_HR_REVIEW": {"APPROVED_FOR_INTERVIEW", "APPROVED_FOR_SCREENING", "REJECTED", "CLOSED", "WITHDRAWN"},
    "APPROVED_FOR_INTERVIEW": {"INTERVIEW_PROPOSED", "REJECTED", "CLOSED", "WITHDRAWN"},
    "INTERVIEW_PROPOSED": {"INTERVIEW_SCHEDULED", "APPROVED_FOR_INTERVIEW", "REJECTED", "CLOSED", "WITHDRAWN"},
    "INTERVIEW_SCHEDULED": {"CLOSED", "WITHDRAWN"},
    "REJECTED": set(), "CLOSED": set(), "WITHDRAWN": set(),
}


def lock_application(db: Session, application_id) -> Application | None:
    """Load an application row with a row lock so concurrent requests cannot race on status."""
    return db.scalar(select(Application).where(Application.id == application_id).with_for_update(of=Application))


def change_status(db: Session, app: Application, new_status: str, *, actor: Actor, action: str,
                  comments: str | None = None, details: dict[str, Any] | None = None) -> None:
    old = app.status
    if new_status not in ALLOWED.get(old, set()):
        raise InvalidTransition(f"Cannot move an application from {old} to {new_status}.")
    app.status = new_status
    if new_status == "REJECTED":
        app.decision_reason = comments
    db.flush()
    write_audit(db, actor=actor, action=action, application_id=app.id, previous_status=old,
                new_status=new_status, comments=comments, details=details)
