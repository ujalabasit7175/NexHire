import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import ORM


class CandidateOut(ORM):
    id: uuid.UUID
    first_name: str | None
    last_name: str | None
    email: str | None
    phone_number: str | None


class ResumeOut(ORM):  # storage_path is deliberately NOT exposed
    id: uuid.UUID
    original_filename: str
    extraction_status: str
    extraction_error: str | None
    uploaded_at: datetime


class EvaluationOut(ORM):
    id: uuid.UUID
    overall_score: float
    criterion_scores: dict[str, Any]
    strengths: list[Any]
    missing_or_unclear_items: list[Any]
    evidence: dict[str, Any]
    parsing_warnings: list[Any]
    recommendation: str
    model_provider: str | None
    evaluated_at: datetime


class AuditOut(ORM):
    id: uuid.UUID
    actor_type: str
    actor_name: str | None
    action: str
    previous_status: str | None
    new_status: str | None
    comments: str | None
    details: dict[str, Any]
    created_at: datetime


class ManualReviewIn(BaseModel):
    first_name: str | None = Field(default=None, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    email: EmailStr | None = None
    phone_number: str | None = Field(default=None, max_length=50)
    resume_text: str = Field(min_length=80, max_length=100_000)
