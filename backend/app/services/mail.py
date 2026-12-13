"""Sending e-mails over SMTP (settings in .env).

Without SMTP_HOST the e-mail is only written to the log, so local development
works without a mail server. Docker Compose sends to Mailpit instead.
"""

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

log = logging.getLogger(__name__)


def send(to: str, subject: str, body: str) -> None:
    """Send a plain-text e-mail. Errors are logged, not raised: this runs after
    the response was sent, so there is nobody to report them to."""
    message = EmailMessage()
    message["From"] = settings.mail_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    if not settings.smtp_host:
        # Plain text, so the link can be copied from the log.
        log.warning(
            "SMTP_HOST is not set, e-mail not sent.\nTo: %s\nSubject: %s\n\n%s", to, subject, body
        )
        return
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_starttls:
                smtp.starttls()
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        log.exception("Sending an e-mail to %s failed", to)
