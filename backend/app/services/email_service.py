
"""Gmail SMTP email service for HireFlow."""

import logging
import os
import smtplib
from email.message import EmailMessage
from pathlib import Path

from dotenv import load_dotenv


log = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")


class EmailError(Exception):
    """Raised when an email cannot be sent."""


def send_email(to: str, subject: str, body: str) -> bool:
    """Send an email using Gmail SMTP."""

    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_username = os.getenv("SMTP_USERNAME")
    smtp_password = os.getenv("SMTP_PASSWORD")
    from_email = os.getenv("SMTP_FROM_EMAIL", smtp_username)

    if not smtp_username or not smtp_password:
        raise EmailError("Gmail SMTP credentials are not configured.")

    if not to:
        raise EmailError("Recipient email address is missing.")

    message = EmailMessage()
    message["From"] = from_email
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    try:
        with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=30) as server:
            server.login(smtp_username, smtp_password)
            server.send_message(message)

        log.info("Email successfully sent to %s", to)
        return True

    except (smtplib.SMTPException, OSError) as exc:
        log.exception("Gmail email delivery failed for %s", to)
        raise EmailError("Gmail could not send the email.") from exc
