
"""Agent 3 - Interview scheduling.

Starts only after HR approval #2. It finds slots where candidate and interviewer are BOTH free and
the interviewer has no conflicting booking, then drafts an invitation. It never sends anything:
sending happens in the HR confirmation endpoint (approval #3).
"""

import secrets
import uuid
from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.errors import AgentPreconditionError
from app.core.config import settings
from app.models.application import Application
from app.models.scheduling import (
    CandidateAvailability,
    InterviewerAvailability,
    InterviewSchedule,
    InterviewSlot,
)
from app.models.user import User
from app.services.audit_service import Actor
from app.services.slot_finder import find_slots
from app.services.state_machine import change_status

AGENT = Actor.agent("Agent 3 (Interview Scheduler)")


def validate_timezone(tz: str) -> str:
    try:
        ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError, KeyError):
        raise AgentPreconditionError(
            "Unknown timezone. Use an IANA name such as Europe/London."
        ) from None
    return tz


def booked_blocks(
    db: Session,
    interviewer_id: uuid.UUID,
    exclude_schedule: uuid.UUID | None = None,
):
    """Slots already confirmed for this interviewer on other applications."""

    q = (
        select(InterviewSlot.start_at, InterviewSlot.end_at)
        .join(
            InterviewSchedule,
            InterviewSchedule.id == InterviewSlot.interview_schedule_id,
        )
        .where(
            InterviewSchedule.interviewer_user_id == interviewer_id,
            InterviewSchedule.status.in_(("APPROVED", "SENT")),
            InterviewSlot.slot_status == "SELECTED",
        )
    )

    if exclude_schedule:
        q = q.where(InterviewSchedule.id != exclude_schedule)

    return [(s, e) for s, e in db.execute(q).all()]


def windows(db: Session, interviewer_id: uuid.UUID):
    rows = db.scalars(
        select(InterviewerAvailability).where(
            InterviewerAvailability.interviewer_user_id == interviewer_id
        )
    ).all()

    free = [
        (r.available_from, r.available_to)
        for r in rows
        if r.availability_type == "AVAILABLE"
    ]

    busy = [
        (r.available_from, r.available_to)
        for r in rows
        if r.availability_type == "UNAVAILABLE"
    ]

    return free, busy


def format_slot(start: datetime, end: datetime, tz: str) -> str:
    z = ZoneInfo(tz)
    s = start.astimezone(z)
    e = end.astimezone(z)

    return f"{s:%A, %d %B %Y}, {s:%H:%M}-{e:%H:%M} ({tz})"


def propose(
    db: Session,
    app: Application,
    interviewer_id: uuid.UUID,
    duration: int,
    tz: str,
) -> InterviewSchedule:

    if app.status != "APPROVED_FOR_INTERVIEW":
        raise AgentPreconditionError(
            "Scheduling can only start after HR approves the candidate for interview."
        )

    validate_timezone(tz)

    interviewer = db.get(User, interviewer_id)

    if (
        not interviewer
        or not interviewer.is_active
        or interviewer.role not in ("HR", "EMPLOYEE", "INTERVIEWER")
    ):
        raise AgentPreconditionError(
            "The selected user is not an active interviewer, HR, or employee."
        )

    cand_rows = db.scalars(
        select(CandidateAvailability).where(
            CandidateAvailability.application_id == app.id
        )
    ).all()

    if not cand_rows:
        raise AgentPreconditionError(
            "Add the candidate's availability before proposing interview times."
        )

    free, busy = windows(db, interviewer_id)

    if not free:
        raise AgentPreconditionError(
            "The interviewer has no availability entered."
        )

    slots = find_slots(
        candidate=[
            (r.available_from, r.available_to)
            for r in cand_rows
        ],
        interviewer_free=free,
        blocked=busy + booked_blocks(db, interviewer_id),
        duration_minutes=duration,
        tz=tz,
    )

    if not slots:
        raise AgentPreconditionError(
            "No common free slots were found in the next 10 business days."
        )

    name = app.candidate.display_name

    schedule = InterviewSchedule(
        application_id=app.id,
        interviewer_user_id=interviewer_id,
        duration_minutes=duration,
        timezone=tz,
        meeting_link=(
            f"{settings.meeting_link_base.rstrip('/')}/"
            f"{secrets.token_urlsafe(12)}"
        ),
        email_subject=f"Interview invitation: {app.job.title}",
        email_body=(
            f"Dear {name},\n\n"
            f"Thank you for your interest in the {app.job.title} role. "
            f"We would like to invite you to a {duration}-minute interview.\n\n"
            f"Time: {{{{SLOT}}}}\n"
            f"Join: {{{{MEETING_LINK}}}}\n\n"
            f"Please reply to this e-mail if you need to change the time.\n\n"
            f"Kind regards,\nThe Hiring Team"
        ),
    )

    db.add(schedule)
    db.flush()

    for start, end in slots:
        db.add(
            InterviewSlot(
                interview_schedule_id=schedule.id,
                start_at=start,
                end_at=end,
                candidate_available=True,
                interviewer_available=True,
                availability_source="MANUAL",
            )
        )

    change_status(
        db,
        app,
        "INTERVIEW_PROPOSED",
        actor=AGENT,
        action="INTERVIEW_PROPOSED",
        details={
            "schedule_id": str(schedule.id),
            "slots": len(slots),
        },
    )

    return schedule
