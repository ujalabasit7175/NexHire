
"""Text extraction (PyMuPDF / python-docx) and contact-detail guessing."""

import re
from pathlib import Path

from app.services.file_storage import PDF_MIME


MAX_PAGES = 30
MAX_CHARS = 100_000

EMAIL_RE = re.compile(
    r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}"
)

PHONE_RE = re.compile(
    r"(?<!\d)\+?\d[\d\s().\-]{7,17}\d(?!\d)"
)


class ExtractionFailed(Exception):
    pass


def extract_text(path: Path, mime: str) -> str:
    """Extract text from PDF or Word documents."""

    try:
        if mime == PDF_MIME:
            import fitz

            with fitz.open(path) as doc:
                if doc.page_count > MAX_PAGES:
                    raise ExtractionFailed(
                        f"PDF has more than {MAX_PAGES} pages."
                    )

                text = "\n".join(
                    page.get_text(sort=True) for page in doc
                )

        else:
            import docx

            document = docx.Document(str(path))

            parts = [
                paragraph.text
                for paragraph in document.paragraphs
            ]

            for table in document.tables:
                for row in table.rows:
                    parts.extend(
                        cell.text for cell in row.cells
                    )

            text = "\n".join(parts)

    except ExtractionFailed:
        raise

    except Exception:
        raise ExtractionFailed(
            "The file could not be read."
        ) from None

    text = re.sub(
        r"[ \t]+",
        " ",
        text.replace("\x00", "")
    ).strip()

    if len(text) < 80:
        raise ExtractionFailed(
            "Very little text was found (scanned image or empty file)."
        )

    return text[:MAX_CHARS]


def _clean_name_candidate(line: str) -> str:
    """Remove contact information and common labels from a line."""

    line = EMAIL_RE.sub(" ", line)
    line = PHONE_RE.sub(" ", line)

    line = re.sub(
        r"https?://\S+|www\.\S+",
        " ",
        line,
        flags=re.IGNORECASE,
    )

    line = re.sub(
        r"\b(linkedin|github|email address|phone|mobile|"
        r"contact|portfolio|website|address)\b",
        " ",
        line,
        flags=re.IGNORECASE,
    )

    line = re.sub(
        r"^(candidate\s+name|full\s+name|name)\s*[:\-]\s*",
        "",
        line,
        flags=re.IGNORECASE,
    )

    line = re.sub(r"[|•,:;()\[\]{}]", " ", line)
    line = re.sub(r"\s+", " ", line)

    return line.strip(" -_\t")


def _is_valid_name(line: str) -> bool:
    """Reject headings, job titles, and non-name text."""

    ignored_phrases = {
        "resume",
        "curriculum vitae",
        "work experience",
        "professional experience",
        "education",
        "skills",
        "technical skills",
        "projects",
        "certifications",
        "computer vision engineer",
        "software engineer",
        "machine learning engineer",
        "ai engineer",
        "data scientist",
        "web developer",
        "profile",
        "summary",
        "objective",
        "contact",
        "work history",
        "about me",
    }

    ignored_words = {
        "engineer",
        "developer",
        "intern",
        "manager",
        "specialist",
        "designer",
        "scientist",
        "analyst",
        "experience",
        "education",
        "skills",
        "projects",
        "resume",
        "curriculum",
        "vitae",
        "linkedin",
        "github",
        "email",
        "phone",
        "mobile",
        "address",
        "professional",
        "technical",
        "computer",
        "vision",
        "machine",
        "learning",
        "artificial",
        "intelligence",
        "university",
        "bachelor",
        "student",
        "internship",
        "portfolio",
        "objective",
        "summary",
        "certification",
    }

    normalized = re.sub(
        r"[^a-z ]",
        "",
        line.lower()
    )

    normalized = re.sub(
        r"\s+",
        " ",
        normalized
    ).strip()

    if not normalized or normalized in ignored_phrases:
        return False

    words = normalized.split()

    if not 2 <= len(words) <= 4:
        return False

    if any(word in ignored_words for word in words):
        return False

    if not all(len(word) >= 2 for word in words):
        return False

    # Names should contain alphabetic words, not headings or sentences.
    if not all(word.isalpha() for word in words):
        return False

    return True


def guess_contact(text: str) -> dict:
    """Extract candidate name, email and phone from resume text."""

    email_match = EMAIL_RE.search(text)
    phone_match = PHONE_RE.search(text)

    email = email_match.group(0) if email_match else None
    phone = phone_match.group(0) if phone_match else None

    lines = [
        re.sub(r"\s+", " ", line).strip()
        for line in text.splitlines()
        if line.strip()
    ]

    first_name = None
    last_name = None

    # Search the first part of the CV, where the candidate's
    # name is normally located.
    for line in lines[:20]:

        # Preserve the text before contact details are removed.
        candidate = _clean_name_candidate(line)

        if not _is_valid_name(candidate):
            continue

        words = candidate.split()

        first_name = words[0].capitalize()
        last_name = " ".join(
            word.capitalize()
            for word in words[1:]
        )

        break

    return {
        "first_name": first_name,
        "last_name": last_name,
        "email": email,
        "phone_number": phone,
    }
