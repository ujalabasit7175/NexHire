
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password
from app.deps import require_hr
from app.models.user import User
from app.schemas.auth import UserBrief, UserCreate, UserOut

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserBrief])
def list_users(
    role: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr)
):
    q = (
        select(User)
        .where(User.is_active.is_(True))
        .order_by(User.full_name)
    )

    if role:
        q = q.where(User.role == role)

    return db.scalars(q).all()


@router.post("", response_model=UserOut, status_code=201)
def create_user(
    body: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_hr)
):
    if db.scalar(
        select(User.id).where(
            func.lower(User.email) == body.email.lower()
        )
    ):
        raise HTTPException(
            409,
            "A user with this email already exists."
        )

    user = User(
        full_name=body.full_name.strip(),
        email=body.email.lower(),
        password_hash=hash_password(body.password),
        role=body.role
    )

    db.add(user)
    db.commit()

    return user
