import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Resume(Base):
    __tablename__ = "resumes"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id"))
    original_filename: Mapped[str]
    storage_path: Mapped[str]
    mime_type: Mapped[str]
    file_size_bytes: Mapped[int]
    file_sha256: Mapped[str | None]
    extracted_text: Mapped[str | None]
    extraction_status: Mapped[str] = mapped_column(default="PENDING")
    extraction_error: Mapped[str | None]
    version_number: Mapped[int] = mapped_column(default=1)
    is_current: Mapped[bool] = mapped_column(default=True)
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    uploaded_at: Mapped[datetime] = mapped_column(server_default=func.now())
    extracted_at: Mapped[datetime | None]


class ResumeEvaluation(Base):
    __tablename__ = "resume_evaluations"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    resume_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("resumes.id"))
    overall_score: Mapped[float]
    criterion_scores: Mapped[dict[str, Any]] = mapped_column(default=dict)
    strengths: Mapped[list[Any]] = mapped_column(default=list)
    missing_or_unclear_items: Mapped[list[Any]] = mapped_column(default=list)
    evidence: Mapped[dict[str, Any]] = mapped_column(default=dict)
    parsing_warnings: Mapped[list[Any]] = mapped_column(default=list)
    recommendation: Mapped[str]
    rubric_snapshot: Mapped[dict[str, Any]]
    model_provider: Mapped[str | None]
    model_name: Mapped[str | None]
    model_version: Mapped[str | None]
    prompt_version: Mapped[str | None]
    evaluated_at: Mapped[datetime] = mapped_column(server_default=func.now())
