import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.candidate import Candidate
from app.models.job import Job


class Application(Base):
    __tablename__ = "applications"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("candidates.id"))
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("jobs.id"))
    status: Mapped[str] = mapped_column(default="RESUME_RECEIVED")
    application_source: Mapped[str | None]
    decision_reason: Mapped[str | None]
    applied_at: Mapped[datetime] = mapped_column(server_default=func.now())

    candidate: Mapped[Candidate] = relationship(lazy="joined", innerjoin=True)
    job: Mapped[Job] = relationship(lazy="select")
