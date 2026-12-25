"""Password hashing, JWT handling and login throttling."""
import time
import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import HTTPException

from app.core.config import settings

ALGORITHM = "HS256"


def _pw(p: str) -> bytes:
    return p.encode("utf-8")[:72]  # bcrypt input limit


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_pw(password), bcrypt.gensalt(rounds=12)).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_pw(password), hashed.encode())
    except ValueError:
        return False


# Used so login takes the same time whether or not the e-mail exists.
DUMMY_HASH = hash_password("not-a-real-password")


def create_access_token(user_id: uuid.UUID) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user_id), "iat": now, "exp": now + timedelta(minutes=settings.access_token_minutes)}
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> uuid.UUID | None:
    try:
        data = jwt.decode(token, settings.secret_key.get_secret_value(), algorithms=[ALGORITHM],
                          options={"require": ["exp", "sub"]})
        return uuid.UUID(data["sub"])
    except (jwt.PyJWTError, ValueError):
        return None


class LoginLimiter:
    """In-memory brute-force protection (use Redis or a gateway limiter if you run several workers)."""

    def __init__(self, max_failures: int = 5, window_seconds: int = 900):
        self.max_failures, self.window = max_failures, window_seconds
        self._fails: dict[str, list[float]] = defaultdict(list)

    def _prune(self, key: str) -> list[float]:
        cutoff = time.time() - self.window
        self._fails[key] = [t for t in self._fails[key] if t > cutoff]
        return self._fails[key]

    def check(self, key: str) -> None:
        if len(self._prune(key)) >= self.max_failures:
            raise HTTPException(429, "Too many failed attempts. Try again later.")

    def fail(self, key: str) -> None:
        self._prune(key).append(time.time())

    def reset(self, key: str) -> None:
        self._fails.pop(key, None)


login_limiter = LoginLimiter()
