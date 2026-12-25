from datetime import datetime

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class DecisionIn(BaseModel):
    decision: str = Field(pattern="^(APPROVE|REJECT)$")
    comment: str | None = Field(default=None, max_length=2000)
    override_score: float | None = Field(default=None, ge=0, le=100)


class WindowIn(BaseModel):
    available_from: AwareDatetime
    available_to: AwareDatetime
    timezone: str = Field(min_length=1, max_length=100)
