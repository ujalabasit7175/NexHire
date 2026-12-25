import hashlib
import secrets
from datetime import datetime, timedelta, timezone


def generate_candidate_token() -> tuple[str, str, datetime]:
    token = secrets.token_urlsafe(32)

    token_hash = hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()

    expires_at = datetime.now(timezone.utc) + timedelta(days=7)

    return token, token_hash, expires_at


def hash_candidate_token(token: str) -> str:
    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def is_token_valid(
    stored_hash: str | None,
    stored_expiry: datetime | None,
    token: str,
) -> bool:
    if not stored_hash or not stored_expiry:
        return False

    supplied_hash = hash_candidate_token(token)

    if not secrets.compare_digest(stored_hash, supplied_hash):
        return False

    if stored_expiry.tzinfo is None:
        stored_expiry = stored_expiry.replace(tzinfo=timezone.utc)

    return datetime.now(timezone.utc) < stored_expiry