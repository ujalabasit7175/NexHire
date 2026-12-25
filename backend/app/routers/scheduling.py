
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents import agent3_scheduler as agent3
from app.core.database import get_db
from app.deps import get_current_user, require_hr
from app.models.application import Application
from app.models.communication import CommunicationLog
from app.models.scheduling import (
    CandidateAvailability,
    InterviewerAvailability,
    InterviewSchedule,
    InterviewSlot,
)
from app.models.user import User
from app.schemas.common import WindowIn
from app.schemas.scheduling import (
    AvailabilityOut,
    ConfirmIn,
    InterviewerAvailabilityOut,
    InterviewerWindowIn,
    ProposeIn,
    ScheduleOut,
    SlotOut,
)
from app.services.audit_service import Actor, write_audit
from app.services.email_service import EmailError, send_email
from app.services.slot_finder import covers, overlaps
from app.services.state_machine import change_status, lock_application

router = APIRouter(tags=["scheduling"])


def _check_window(start: datetime, end: datetime, tz: str) -> None:
    agent3.validate_timezone(tz)

    if end <= start:
        raise HTTPException(422, "The end time must be after the start time.")

    if end - start > timedelta(days=31):
        raise HTTPException(
            422,
            "An availability window can be at most 31 days long.",
        )


def _schedule_out(db: Session, sched: InterviewSchedule) -> ScheduleOut:
    slots = db.scalars(
        select(InterviewSlot)
        .where(InterviewSlot.interview_schedule_id == sched.id)
        .order_by(InterviewSlot.start_at)
    ).all()

    out = ScheduleOut.model_validate(sched)
    out.slots = [SlotOut.model_validate(s) for s in slots]

    return out


# ---------------------------------------------------------
# CANDIDATE AVAILABILITY
# ---------------------------------------------------------

@router.get(
    "/applications/{application_id}/availability",
    response_model=list[AvailabilityOut],
)
def list_candidate_availability(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    return db.scalars(
        select(CandidateAvailability)
        .where(CandidateAvailability.application_id == application_id)
        .order_by(CandidateAvailability.available_from)
    ).all()


@router.post(
    "/applications/{application_id}/availability",
    response_model=AvailabilityOut,
    status_code=201,
)
def add_candidate_availability(
    application_id: uuid.UUID,
    body: WindowIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    if not db.get(Application, application_id):
        raise HTTPException(404, "Application not found.")

    _check_window(
        body.available_from,
        body.available_to,
        body.timezone,
    )

    row = CandidateAvailability(
        application_id=application_id,
        available_from=body.available_from,
        available_to=body.available_to,
        timezone=body.timezone,
        captured_via="MANUAL",
    )

    db.add(row)

    write_audit(
        db,
        actor=Actor.user(user),
        action="CANDIDATE_AVAILABILITY_ADDED",
        application_id=application_id,
    )

    db.commit()
    db.refresh(row)
    return row


# ---------------------------------------------------------
# INTERVIEWER AVAILABILITY
# ---------------------------------------------------------

def _own_or_hr(user: User, interviewer_id: uuid.UUID) -> None:
    if user.role != "HR" and user.id != interviewer_id:
        raise HTTPException(
            403,
            "You do not have permission to do this.",
        )


@router.get(
    "/interviewers/{user_id}/availability",
    response_model=list[InterviewerAvailabilityOut],
)
def list_interviewer_availability(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _own_or_hr(user, user_id)

    return db.scalars(
        select(InterviewerAvailability)
        .where(
            InterviewerAvailability.interviewer_user_id == user_id,
            InterviewerAvailability.available_to > datetime.now(timezone.utc),
        )
        .order_by(InterviewerAvailability.available_from)
    ).all()


@router.post(
    "/interviewers/{user_id}/availability",
    response_model=InterviewerAvailabilityOut,
    status_code=201,
)
def add_interviewer_availability(
    user_id: uuid.UUID,
    body: InterviewerWindowIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _own_or_hr(user, user_id)

    target = db.get(User, user_id)

    if (
        not target
        or not target.is_active
        or target.role not in ("HR", "INTERVIEWER")
    ):
        raise HTTPException(404, "Interviewer not found.")

    _check_window(
        body.available_from,
        body.available_to,
        body.timezone,
    )

    row = InterviewerAvailability(
        interviewer_user_id=user_id,
        available_from=body.available_from,
        available_to=body.available_to,
        timezone=body.timezone,
        availability_type=body.availability_type,
        source="MANUAL",
    )

    db.add(row)
    db.commit()
    db.refresh(row)

    return row


# ---------------------------------------------------------
# LIST SCHEDULES
# ---------------------------------------------------------

@router.get(
    "/applications/{application_id}/schedules",
    response_model=list[ScheduleOut],
)
def list_schedules(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr),
):
    rows = db.scalars(
        select(InterviewSchedule)
        .where(InterviewSchedule.application_id == application_id)
        .order_by(InterviewSchedule.created_at.desc())
    ).all()

    return [_schedule_out(db, s) for s in rows]


# ---------------------------------------------------------
# PROPOSE AND AUTOMATICALLY CONFIRM THE FIRST MATCH
# ---------------------------------------------------------

@router.post(
    "/applications/{application_id}/schedule/propose",
    response_model=ScheduleOut,
    status_code=201,
)
def propose(
    application_id: uuid.UUID,
    body: ProposeIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    app = lock_application(db, application_id)

    if not app:
        raise HTTPException(404, "Application not found.")

    # Always use the interviewer assigned to this job.
    interviewer_id = app.job.assigned_interviewer_id

    if not interviewer_id:
        raise HTTPException(
            409,
            "No interviewer has been assigned to this job.",
        )

    interviewer = db.get(User, interviewer_id)

    if (
        not interviewer
        or not interviewer.is_active
        or interviewer.role not in ("HR", "INTERVIEWER")
    ):
        raise HTTPException(
            409,
            "The assigned interviewer is no longer available.",
        )

    if body.duration_minutes < 15 or body.duration_minutes > 240:
        raise HTTPException(
            422,
            "Interview duration must be between 15 and 240 minutes.",
        )

    sched = agent3.propose(
        db,
        app,
        interviewer_id,
        body.duration_minutes,
        body.timezone,
    )

    db.commit()
    db.refresh(sched)

    slot = db.scalar(
        select(InterviewSlot)
        .where(
            InterviewSlot.interview_schedule_id == sched.id,
            InterviewSlot.slot_status == "PROPOSED",
        )
        .order_by(InterviewSlot.start_at)
    )

    if not slot:
        sched.status = "FAILED"
        db.commit()

        raise HTTPException(
            409,
            "Agent 3 could not find a matching interview time. "
            "Please check the candidate and assigned interviewer availability.",
        )

    # Prepare a personalized candidate invitation.
    subject = f"Interview invitation: {app.job.title}"

    email_body = (
        f"Hey {app.candidate.display_name},\n\n"
        f"Your interview for the {app.job.title} position has been scheduled.\n\n"
        f"Interviewer: {interviewer.full_name}\n"
        f"Interview date and time: {{{{SLOT}}}}\n"
        f"Meeting link: {{{{MEETING_LINK}}}}\n\n"
        "Please join at the scheduled time.\n\n"
        "Regards,\n"
        "HR Team"
    )

    confirmation = ConfirmIn(
        slot_id=slot.id,
        email_subject=subject,
        email_body=email_body,
    )

    return confirm(
        sched.id,
        confirmation,
        db,
        user,
    )


# ---------------------------------------------------------
# CANCEL A PROPOSED SCHEDULE
# ---------------------------------------------------------

@router.post(
    "/schedules/{schedule_id}/cancel",
    response_model=ScheduleOut,
)
def cancel(
    schedule_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    sched = db.get(InterviewSchedule, schedule_id)

    if not sched:
        raise HTTPException(404, "Schedule not found.")

    app = lock_application(db, sched.application_id)

    if sched.status != "PROPOSED":
        raise HTTPException(
            409,
            "Only a proposed schedule can be cancelled.",
        )

    sched.status = "CANCELLED"

    for slot in db.scalars(
        select(InterviewSlot).where(
            InterviewSlot.interview_schedule_id == sched.id
        )
    ):
        slot.slot_status = "EXPIRED"

    change_status(
        db,
        app,
        "APPROVED_FOR_INTERVIEW",
        actor=Actor.user(user),
        action="SCHEDULE_CANCELLED",
        details={"schedule_id": str(sched.id)},
    )

    db.commit()

    return _schedule_out(db, sched)


# ---------------------------------------------------------
# CONFIRM INTERVIEW AND SEND TWO SEPARATE EMAILS
# ---------------------------------------------------------

@router.post(
    "/schedules/{schedule_id}/confirm",
    response_model=ScheduleOut,
)
def confirm(
    schedule_id: uuid.UUID,
    body: ConfirmIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr),
):
    sched = db.get(InterviewSchedule, schedule_id)

    if not sched:
        raise HTTPException(404, "Schedule not found.")

    app = lock_application(db, sched.application_id)

    if sched.status != "PROPOSED" or app.status != "INTERVIEW_PROPOSED":
        raise HTTPException(
            409,
            "This schedule is no longer awaiting confirmation.",
        )

    candidate_email = app.candidate.email
    hr_email = user.email

    if not candidate_email:
        raise HTTPException(
            409,
            "The candidate has no email address on file.",
        )

    if not hr_email:
        raise HTTPException(
            409,
            "The logged-in HR account has no email address.",
        )

    interviewer = db.scalar(
        select(User)
        .where(User.id == sched.interviewer_user_id)
        .with_for_update()
    )

    # Make sure the schedule still belongs to the job's assigned interviewer.
    if (
        not interviewer
        or not interviewer.is_active
        or interviewer.role not in ("HR", "INTERVIEWER")
        or app.job.assigned_interviewer_id != interviewer.id
    ):
        raise HTTPException(
            409,
            "The assigned interviewer is no longer available or has changed.",
        )

    if not interviewer.email:
        raise HTTPException(
            409,
            "The assigned interviewer has no email address.",
        )

    slot = db.get(InterviewSlot, body.slot_id)

    if (
        not slot
        or slot.interview_schedule_id != sched.id
        or slot.slot_status != "PROPOSED"
    ):
        raise HTTPException(404, "Slot not found.")

    candidate_windows = [
        (r.available_from, r.available_to)
        for r in db.scalars(
            select(CandidateAvailability).where(
                CandidateAvailability.application_id == app.id
            )
        )
    ]

    interviewer_free, interviewer_busy = agent3.windows(
        db,
        interviewer.id,
    )

    blocked = interviewer_busy + agent3.booked_blocks(
        db,
        interviewer.id,
        exclude_schedule=sched.id,
    )

    if (
        slot.start_at < datetime.now(timezone.utc)
        or not covers(candidate_windows, slot.start_at, slot.end_at)
        or not covers(interviewer_free, slot.start_at, slot.end_at)
        or overlaps(blocked, slot.start_at, slot.end_at)
    ):
        slot.slot_status = "EXPIRED"
        db.commit()

        raise HTTPException(
            409,
            "That time slot is no longer available. Propose new times.",
        )

    slot_text = agent3.format_slot(
        slot.start_at,
        slot.end_at,
        sched.timezone,
    )

    # Personalized candidate email.
    subject = " ".join(body.email_subject.split())

    message = (
        body.email_body
        .replace("{{SLOT}}", slot_text)
        .replace("{{MEETING_LINK}}", sched.meeting_link or "")
    )

    # Separate personalized interviewer email.
    interviewer_subject = f"Interview Assignment: {app.job.title}"

    interviewer_message = (
        f"Hey {interviewer.full_name},\n\n"
        f"You have been assigned to conduct an interview.\n\n"
        f"Candidate: {app.candidate.display_name}\n"
        f"Position: {app.job.title}\n"
        f"Interview date and time: {slot_text}\n"
        f"Duration: {sched.duration_minutes} minutes\n"
        f"Meeting link: {sched.meeting_link or 'Not provided'}\n\n"
        "Please conduct the interview at the scheduled date and time.\n\n"
        "Regards,\n"
        "HR Team"
    )

    for existing_slot in db.scalars(
        select(InterviewSlot).where(
            InterviewSlot.interview_schedule_id == sched.id
        )
    ):
        existing_slot.slot_status = (
            "SELECTED" if existing_slot.id == slot.id else "EXPIRED"
        )

    now = datetime.now(timezone.utc)

    sched.status = "APPROVED"
    sched.approved_by = user.id
    sched.approved_at = now
    sched.email_subject = subject
    sched.email_body = message
    sched.provider_event_id = f"mock-{uuid.uuid4().hex[:12]}"

    # Send only to the candidate and assigned interviewer.
    recipients = [
        ("candidate", candidate_email, subject, message),
        (
            "interviewer",
            interviewer.email,
            interviewer_subject,
            interviewer_message,
        ),
    ]

    unique_recipients = []
    seen_emails = set()

    for recipient_type, email, email_subject, email_message in recipients:
        normalized = email.strip().lower()

        if normalized not in seen_emails:
            seen_emails.add(normalized)
            unique_recipients.append(
                (recipient_type, email, email_subject, email_message)
            )

    logs = []

    for recipient_type, email, email_subject, email_message in unique_recipients:
        log = CommunicationLog(
            application_id=app.id,
            interview_schedule_id=sched.id,
            communication_type="EMAIL",
            direction="OUTBOUND",
            recipient=email,
            sender=hr_email,
            subject=email_subject,
            message_body=email_message,
            idempotency_key=f"invite-{sched.id}-{recipient_type}",
        )

        db.add(log)
        logs.append(
            (recipient_type, email, email_subject, email_message, log)
        )

    write_audit(
        db,
        actor=Actor.user(user),
        action="HR_APPROVED_INTERVIEW_INVITE",
        application_id=app.id,
        details={
            "schedule_id": str(sched.id),
            "slot_id": str(slot.id),
            "candidate_email": candidate_email,
            "interviewer_email": interviewer.email,
            "hr_email": hr_email,
        },
    )

    db.commit()

    results = []

    for recipient_type, email, email_subject, email_message, log in logs:
        try:
            provider = send_email(
                email,
                email_subject,
                email_message,
            )

            log.delivery_status = "SENT"
            log.provider_name = provider
            log.sent_at = datetime.now(timezone.utc)

            results.append((recipient_type, True))

        except EmailError:
            log.delivery_status = "FAILED"
            results.append((recipient_type, False))

    candidate_sent = next(
        (success for kind, success in results if kind == "candidate"),
        False,
    )

    interviewer_sent = next(
        (success for kind, success in results if kind == "interviewer"),
        False,
    )

    if not candidate_sent:
        sched.status = "FAILED"

        change_status(
            db,
            app,
            "APPROVED_FOR_INTERVIEW",
            actor=Actor.system(),
            action="CANDIDATE_INVITE_SEND_FAILED",
            details={"schedule_id": str(sched.id)},
        )

        db.commit()

        raise HTTPException(
            502,
            "The candidate invitation could not be sent. "
            "Check the email configuration and communication logs.",
        )

    sched.status = "SENT"
    sched.sent_at = datetime.now(timezone.utc)

    change_status(
        db,
        app,
        "INTERVIEW_SCHEDULED",
        actor=Actor.user(user),
        action="INVITE_SENT",
        details={
            "schedule_id": str(sched.id),
            "candidate_email_sent": True,
            "interviewer_email_sent": interviewer_sent,
        },
    )

    db.commit()

    if not interviewer_sent:
        raise HTTPException(
            502,
            "The candidate invitation was sent, but the interviewer "
            "notification failed. Check the communication logs.",
        )

    return _schedule_out(db, sched)
