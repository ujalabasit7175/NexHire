import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class CandidateAvailability(Base):
    __tablename__ = "candidate_availability"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id"))
    available_from: Mapped[datetime]
    available_to: Mapped[datetime]
    timezone: Mapped[str]
    captured_via: Mapped[str] = mapped_column(default="MANUAL")
    submitted_at: Mapped[datetime] = mapped_column(server_default=func.now())


class InterviewerAvailability(Base):
    __tablename__ = "interviewer_availability"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    interviewer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    available_from: Mapped[datetime]
    available_to: Mapped[datetime]
    timezone: Mapped[str]
    availability_type: Mapped[str]
    source: Mapped[str] = mapped_column(default="MANUAL")
    external_event_id: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class InterviewSchedule(Base):
    __tablename__ = "interview_schedules"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id"))
    interviewer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    duration_minutes: Mapped[int] = mapped_column(default=45)
    timezone: Mapped[str]
    status: Mapped[str] = mapped_column(default="PROPOSED")
    meeting_link: Mapped[str | None]
    meeting_location: Mapped[str | None]
    email_subject: Mapped[str | None]
    email_body: Mapped[str | None]
    approved_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    approved_at: Mapped[datetime | None]
    sent_at: Mapped[datetime | None]
    provider_event_id: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class InterviewSlot(Base):
    __tablename__ = "interview_slots"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    interview_schedule_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("interview_schedules.id"))
    start_at: Mapped[datetime]
    end_at: Mapped[datetime]
    candidate_available: Mapped[bool] = mapped_column(default=False)
    interviewer_available: Mapped[bool] = mapped_column(default=False)
    availability_source: Mapped[str] = mapped_column(default="MANUAL")
    slot_status: Mapped[str] = mapped_column(default="PROPOSED")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
