"""Human approval checkpoints #1 and #2 (checkpoint #3 lives in scheduling.py). Enforced server-side."""
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from datetime import datetime, timezone

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.agents import agent2_screening
from app.core.database import get_db
from app.deps import require_hr
from app.models.screening import ScreeningCall
from app.models.user import User
from app.schemas.common import DecisionIn
from app.services.audit_service import Actor
from app.services.state_machine import change_status, lock_application

router = APIRouter(tags=["approvals"])


def _load(db: Session, application_id: uuid.UUID, expected: str):
    app = lock_application(db, application_id)
    if not app:
        raise HTTPException(404, "Application not found.")
    if app.status != expected:
        raise HTTPException(409, f"This decision is only allowed while the application is {expected}.")
    return app


def _need_reason(body: DecisionIn):
    if body.decision == "REJECT" and not (body.comment and body.comment.strip()):
        raise HTTPException(422, "A reason is required when rejecting a candidate.")


@router.post("/applications/{application_id}/approve-scoring")
def approve_scoring(application_id: uuid.UUID, body: DecisionIn, db: Session = Depends(get_db), user: User = Depends(require_hr)):
    """Approval #1: only here can a scored candidate move to screening (which starts Agent 2)."""
    _need_reason(body)
    app = _load(db, application_id, "SCORED_HR_REVIEW")
    details = {"override_score": body.override_score} if body.override_score is not None else None
    if body.decision == "APPROVE":
        change_status(db, app, "APPROVED_FOR_SCREENING", actor=Actor.user(user), action="HR_APPROVED_SCORING",
                      comments=body.comment, details=details)
        agent2_screening.prepare_call(db, app)
    else:
        change_status(db, app, "REJECTED", actor=Actor.user(user), action="HR_REJECTED_AT_SCORING", comments=body.comment, details=details)
    db.commit()
    return {"status": app.status}


@router.post("/applications/{application_id}/approve-screening-result")
def approve_screening(application_id: uuid.UUID, body: DecisionIn, db: Session = Depends(get_db), user: User = Depends(require_hr)):
    """Approval #2: only here can a screened candidate move to interview scheduling (Agent 3)."""
    _need_reason(body)
    app = _load(db, application_id, "SCREENING_COMPLETED_HR_REVIEW")
    if body.decision == "APPROVE":
        change_status(db, app, "APPROVED_FOR_INTERVIEW", actor=Actor.user(user), action="HR_APPROVED_SCREENING", comments=body.comment)
    else:
        change_status(db, app, "REJECTED", actor=Actor.user(user), action="HR_REJECTED_AT_SCREENING", comments=body.comment)
    db.commit()
    return {"status": app.status}


class TerminateIn(BaseModel):
    outcome: str = Field(pattern="^(REJECTED|CLOSED|WITHDRAWN)$")
    comment: str | None = Field(default=None, max_length=2000)


@router.post("/applications/{application_id}/terminate")
def terminate(application_id: uuid.UUID, body: TerminateIn, db: Session = Depends(get_db), user: User = Depends(require_hr)):
    if body.outcome == "REJECTED" and not (body.comment and body.comment.strip()):
        raise HTTPException(422, "A reason is required when rejecting a candidate.")
    app = lock_application(db, application_id)
    if not app:
        raise HTTPException(404, "Application not found.")
    change_status(db, app, body.outcome, actor=Actor.user(user), action=f"HR_{body.outcome}", comments=body.comment)
    db.execute(update(ScreeningCall).where(ScreeningCall.application_id == app.id,  # close any open call
               ScreeningCall.call_status.in_(("PENDING", "IN_PROGRESS", "ESCALATED_TO_HUMAN")))
               .values(call_status="CANCELLED", completed_at=datetime.now(timezone.utc)))
    db.commit()
    return {"status": app.status}
