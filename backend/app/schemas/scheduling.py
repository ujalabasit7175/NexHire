
import uuid
from datetime import datetime

from pydantic import AwareDatetime, BaseModel, Field

from app.schemas.common import ORM


class InterviewerWindowIn(BaseModel):
    available_from: AwareDatetime
    available_to: AwareDatetime
    timezone: str = Field(min_length=1, max_length=100)
    availability_type: str = Field(
        default="AVAILABLE",
        pattern="^(AVAILABLE|UNAVAILABLE)$",
    )


class ProposeIn(BaseModel):
    duration_minutes: int = Field(default=45, ge=15, le=240)
    timezone: str = Field(default="UTC", max_length=100)


class ConfirmIn(BaseModel):
    slot_id: uuid.UUID
    email_subject: str = Field(min_length=1, max_length=300)
    email_body: str = Field(min_length=1, max_length=8000)


class SlotOut(ORM):
    id: uuid.UUID
    start_at: datetime
    end_at: datetime
    slot_status: str


class AvailabilityOut(ORM):
    id: uuid.UUID
    available_from: datetime
    available_to: datetime
    timezone: str


class InterviewerAvailabilityOut(AvailabilityOut):
    availability_type: str


class ScheduleOut(ORM):
    id: uuid.UUID
    interviewer_user_id: uuid.UUID
    duration_minutes: int
    timezone: str
    status: str
    meeting_link: str | None
    email_subject: str | None
    email_body: str | None
    approved_at: datetime | None
    sent_at: datetime | None
    created_at: datetime
    slots: list[SlotOut] = []
