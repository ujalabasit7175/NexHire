import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.schemas.common import ORM


class ConsentIn(BaseModel):
    granted: bool

class CandidateAccessOut(BaseModel):
    job_title: str
    consent_status: str
    call_status: str


class CandidateSessionOut(BaseModel):
    consent_status: str
    signed_url: str | None = None

class AnswerIn(BaseModel):
    question_order: int = Field(ge=1, le=100)
    answer_text: str | None = Field(default=None, max_length=4000)
    answer_status: str = Field(default="ANSWERED", pattern="^(ANSWERED|UNCLEAR|DECLINED)$")


class CancelIn(BaseModel):
    reason: str = Field(default="CANCELLED", pattern="^(CANCELLED|NO_ANSWER|FAILED)$")


class ResponseOut(ORM):
    question_order: int
    question_text_snapshot: str
    answer_text: str | None
    answer_status: str


class CallOut(ORM):
    id: uuid.UUID
    attempt_number: int
    call_status: str
    consent_status: str
    summary: str | None
    unresolved_questions: list[Any]
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
