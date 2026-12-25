"""Create the first admin/HR/interviewer user. The password is typed interactively (never a CLI argument).

Usage (from backend/):  python -m scripts.create_user
"""
import getpass
import sys

from sqlalchemy import func, select

sys.path.insert(0, ".")
from app.core.database import SessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.user import User  # noqa: E402


def main() -> None:
    name = input("Full name: ").strip()
    email = input("Email: ").strip().lower()
    role = input("Role (ADMIN / HR / INTERVIEWER): ").strip().upper()
    if role not in ("ADMIN", "HR", "INTERVIEWER") or not name or "@" not in email:
        sys.exit("Invalid input.")
    password = getpass.getpass("Password (min 12 chars): ")
    if len(password) < 12 or password != getpass.getpass("Repeat password: "):
        sys.exit("Passwords must match and be at least 12 characters.")
    with SessionLocal() as db:
        if db.scalar(select(User.id).where(func.lower(User.email) == email)):
            sys.exit("A user with this email already exists.")
        db.add(User(full_name=name, email=email, password_hash=hash_password(password), role=role))
        db.commit()
    print("User created.")


if __name__ == "__main__":
    main()
