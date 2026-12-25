
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import ORM


class SkillIn(BaseModel):
    skill_name: str = Field(min_length=1, max_length=150)
    skill_type: Literal["REQUIRED", "PREFERRED"]


class CriterionIn(BaseModel):
    criterion_name: str = Field(min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    weight: float = Field(ge=0, le=100)
    is_active: bool = True


class QuestionIn(BaseModel):
    question_text: str = Field(min_length=1, max_length=1000)
    question_category: str | None = Field(default=None, max_length=100)
    is_required: bool = True
    is_active: bool = True


class JobIn(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=20000)

    min_experience_years: float | None = Field(default=None, ge=0, le=60)
    location: str | None = Field(default=None, max_length=255)
    work_mode: Literal["ONSITE", "REMOTE", "HYBRID"] | None = None
    employment_type: Literal[
        "FULL_TIME",
        "PART_TIME",
        "CONTRACT",
        "INTERNSHIP",
        "TEMPORARY",
    ] | None = None

    status: Literal["DRAFT", "OPEN", "CLOSED", "ARCHIVED"] = "DRAFT"

    assigned_interviewer_id: uuid.UUID | None = None

    skills: list[SkillIn] = Field(default_factory=list, max_length=60)
    criteria: list[CriterionIn] = Field(default_factory=list, max_length=15)
    questions: list[QuestionIn] = Field(default_factory=list, max_length=30)


class SkillOut(ORM):
    skill_name: str
    skill_type: str


class CriterionOut(ORM):
    criterion_name: str
    description: str | None
    weight: Decimal
    is_active: bool


class QuestionOut(ORM):
    id: uuid.UUID
    question_text: str
    question_category: str | None
    is_required: bool
    is_active: bool


class JobOut(ORM):
    id: uuid.UUID
    title: str
    description: str
    min_experience_years: Decimal | None
    location: str | None
    work_mode: str | None
    employment_type: str | None
    status: str
    created_at: datetime

    assigned_interviewer_id: uuid.UUID | None

    skills: list[SkillOut]
    criteria: list[CriterionOut]
    questions: list[QuestionOut]
