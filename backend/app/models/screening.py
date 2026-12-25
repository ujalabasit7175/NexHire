import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ScreeningCall(Base):
    __tablename__ = "screening_calls"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id"))
    attempt_number: Mapped[int] = mapped_column(default=1)
    call_status: Mapped[str] = mapped_column(default="PENDING")
    consent_status: Mapped[str] = mapped_column(default="PENDING")
    consent_recorded_at: Mapped[datetime | None]
    transcript_text: Mapped[str | None]
    summary: Mapped[str | None]
    unresolved_questions: Mapped[list[Any]] = mapped_column(default=list)
    recording_path: Mapped[str | None]
    provider_name: Mapped[str | None]
    provider_call_id: Mapped[str | None]
    candidate_access_token_hash: Mapped[str | None]
    candidate_access_expires_at: Mapped[datetime | None]
    started_at: Mapped[datetime | None]
    completed_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class ScreeningResponse(Base):
    __tablename__ = "screening_responses"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    screening_call_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("screening_calls.id"))
    job_question_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("job_screening_questions.id"))
    question_text_snapshot: Mapped[str]
    answer_text: Mapped[str | None]
    recording_path: Mapped[str | None]
    answer_status: Mapped[str] = mapped_column(default="UNANSWERED")
    question_order: Mapped[int]
    asked_at: Mapped[datetime | None]
    answered_at: Mapped[datetime | None]
