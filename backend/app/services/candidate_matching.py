from sqlalchemy import select
from rapidfuzz import fuzz

from app.models.candidate import Candidate


def normalize_phone(phone):
    if not phone:
        return ""
    return "".join(char for char in phone if char.isdigit())


def find_exact_match(db, contact):
    email = (contact.get("email") or "").strip().lower()
    phone = normalize_phone(contact.get("phone"))

    # First, check email
    if email:
        candidate = db.scalar(
            select(Candidate).where(
                Candidate.email.ilike(email)
            )
        )
        if candidate:
            return candidate, "email"

    # Next, check phone number
    if phone:
        candidates = db.scalars(
            select(Candidate).where(
                Candidate.phone_number.is_not(None)
            )
        ).all()

        for candidate in candidates:
            if normalize_phone(candidate.phone_number) == phone:
                return candidate, "phone"

    return None, None


def find_possible_name_matches(db, contact, limit=3):
    first = contact.get("first_name") or ""
    last = contact.get("last_name") or ""
    uploaded_name = f"{first} {last}".strip()

    if not uploaded_name:
        return []

    candidates = db.scalars(select(Candidate)).all()
    matches = []

    for candidate in candidates:
        existing_name = candidate.display_name

        if existing_name == "Unknown candidate":
            continue

        score = fuzz.token_sort_ratio(
            uploaded_name,
            existing_name
        )

        if score >= 90:
            matches.append((candidate, score))

    matches.sort(key=lambda item: item[1], reverse=True)

    return matches[:limit]