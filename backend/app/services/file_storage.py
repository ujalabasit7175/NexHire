"""Private resume storage. Files get random names; user-supplied filenames are never used as paths."""
import hashlib
import os
import re
import secrets
import zipfile
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings

PDF_MIME = "application/pdf"
DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


class UploadRejected(Exception):
    pass


@dataclass
class StoredFile:
    relative_path: str
    sha256: str
    size: int
    mime: str
    original_name: str


def _root() -> Path:
    root = Path(settings.storage_dir).resolve()
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    return root


def clean_filename(name: str | None) -> str:
    base = os.path.basename((name or "resume").replace("\\", "/"))
    base = re.sub(r"[\x00-\x1f\x7f]", "", base).strip()
    return (base or "resume")[:200]


def _sniff(data: bytes, filename: str) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf") and data.startswith(b"%PDF-"):
        return PDF_MIME
    if lower.endswith(".docx") and data.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(BytesIO(data)) as z:
                names = z.namelist()
                if "word/document.xml" not in names:
                    raise UploadRejected("The file is not a valid Word document.")
                if sum(i.file_size for i in z.infolist()) > 50 * 1024 * 1024:  # zip-bomb guard
                    raise UploadRejected("The document is too large when unpacked.")
        except zipfile.BadZipFile:
            raise UploadRejected("The file is not a valid Word document.") from None
        return DOCX_MIME
    raise UploadRejected("Only PDF and DOCX files are accepted.")


def save_upload(upload: UploadFile) -> StoredFile:
    limit = settings.max_upload_mb * 1024 * 1024
    chunks, size = [], 0
    while True:
        chunk = upload.file.read(64 * 1024)
        if not chunk:
            break
        size += len(chunk)
        if size > limit:
            raise UploadRejected(f"File exceeds the {settings.max_upload_mb} MB limit.")
        chunks.append(chunk)
    data = b"".join(chunks)
    if size == 0:
        raise UploadRejected("The file is empty.")
    name = clean_filename(upload.filename)
    mime = _sniff(data, name)
    ext = ".pdf" if mime == PDF_MIME else ".docx"
    rel = f"resumes/{secrets.token_hex(16)}{ext}"
    path = _root() / rel
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as fh:
        fh.write(data)
    return StoredFile(rel, hashlib.sha256(data).hexdigest(), size, mime, name)


def absolute_path(relative_path: str) -> Path:
    path = (_root() / relative_path).resolve()
    if _root() not in path.parents:
        raise ValueError("Invalid storage path")
    return path


def delete_file(relative_path: str) -> None:
    try:
        absolute_path(relative_path).unlink(missing_ok=True)
    except (OSError, ValueError):
        pass
def save_audio_upload(upload: UploadFile) -> StoredFile:
    """Save a private WebM microphone recording."""

    name = clean_filename(upload.filename)

    if not name.lower().endswith(".webm"):
        raise UploadRejected("Only WebM audio recordings are accepted.")

    limit = settings.max_upload_mb * 1024 * 1024
    chunks = []
    size = 0

    while True:
        chunk = upload.file.read(64 * 1024)
        if not chunk:
            break

        size += len(chunk)
        if size > limit:
            raise UploadRejected("Audio recording is too large.")

        chunks.append(chunk)

    data = b"".join(chunks)

    if not data or not data.startswith(b"\x1a\x45\xdf\xa3"):
        raise UploadRejected("Invalid WebM audio recording.")

    relative_path = f"recordings/{secrets.token_hex(16)}.webm"
    path = _root() / relative_path
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)

    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)

    with os.fdopen(fd, "wb") as file:
        file.write(data)

    return StoredFile(
        relative_path,
        hashlib.sha256(data).hexdigest(),
        size,
        "audio/webm",
        name,
    )