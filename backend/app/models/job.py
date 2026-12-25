
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    title: Mapped[str]
    description: Mapped[str]
    min_experience_years: Mapped[Decimal | None]
    location: Mapped[str | None]
    work_mode: Mapped[str | None]
    employment_type: Mapped[str | None]
    status: Mapped[str] = mapped_column(default="DRAFT")
    created_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    assigned_interviewer_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
        index=True,
    )

    assigned_interviewer: Mapped["User | None"] = relationship(
        "User",
        foreign_keys=[assigned_interviewer_id],
        lazy="joined",
    )

    skills: Mapped[list["JobSkill"]] = relationship(
        lazy="selectin",
        order_by="JobSkill.created_at",
    )

    criteria: Mapped[list["JobScoringCriterion"]] = relationship(
        lazy="selectin",
        order_by="JobScoringCriterion.sort_order",
    )

    questions: Mapped[list["JobScreeningQuestion"]] = relationship(
        lazy="selectin",
        order_by="JobScreeningQuestion.display_order",
    )


class JobSkill(Base):
    __tablename__ = "job_skills"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("jobs.id"))
    skill_name: Mapped[str]
    skill_type: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class JobScoringCriterion(Base):
    __tablename__ = "job_scoring_criteria"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("jobs.id"))
    criterion_name: Mapped[str]
    description: Mapped[str | None]
    weight: Mapped[Decimal]
    sort_order: Mapped[int] = mapped_column(default=0)
    is_active: Mapped[bool] = mapped_column(default=True)


class JobScreeningQuestion(Base):
    __tablename__ = "job_screening_questions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("jobs.id"))
    question_text: Mapped[str]
    question_category: Mapped[str | None]
    display_order: Mapped[int] = mapped_column(default=1)
    is_required: Mapped[bool] = mapped_column(default=True)
    is_active: Mapped[bool] = mapped_column(default=True)
