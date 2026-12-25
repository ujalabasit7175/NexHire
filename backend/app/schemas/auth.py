
import uuid

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import ORM


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(ORM):
    id: uuid.UUID
    full_name: str
    email: str
    role: str


class UserBrief(ORM):
    id: uuid.UUID
    full_name: str
    role: str


class UserCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    role: str = Field(pattern="^(HR|EMPLOYEE)$")
