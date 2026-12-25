import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class CommunicationLog(Base):
    __tablename__ = "communication_logs"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id"))
    interview_schedule_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("interview_schedules.id"))
    screening_call_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("screening_calls.id"))
    communication_type: Mapped[str]
    direction: Mapped[str]
    recipient: Mapped[str]
    sender: Mapped[str | None]
    subject: Mapped[str | None]
    message_body: Mapped[str | None]
    delivery_status: Mapped[str] = mapped_column(default="PENDING")
    provider_name: Mapped[str | None]
    provider_message_id: Mapped[str | None]
    idempotency_key: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    sent_at: Mapped[datetime | None]
    delivered_at: Mapped[datetime | None]
