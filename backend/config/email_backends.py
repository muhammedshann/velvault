"""Email backend that sends through Brevo's HTTPS API.

Some hosts (e.g. Render's free tier) block the outbound network ports used by
classic SMTP email, which makes Gmail/SMTP sending hang and fail. Brevo's API
is a normal HTTPS request (port 443), which those hosts allow — so this backend
delivers reliably where SMTP cannot. It's selected automatically in settings.py
whenever BREVO_API_KEY is set.
"""
import logging
from email.utils import parseaddr

import requests
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

logger = logging.getLogger(__name__)

BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email"


class BrevoAPIBackend(BaseEmailBackend):
    """Django email backend that posts each message to Brevo's transactional API."""

    def send_messages(self, email_messages):
        if not email_messages:
            return 0

        api_key = getattr(settings, "BREVO_API_KEY", "")
        if not api_key:
            if not self.fail_silently:
                raise RuntimeError("BREVO_API_KEY is not set")
            return 0

        timeout = getattr(settings, "EMAIL_TIMEOUT", 15)
        sent = 0
        for message in email_messages:
            from_name, from_email = parseaddr(message.from_email or settings.DEFAULT_FROM_EMAIL)
            payload = {
                "sender": {"email": from_email, "name": from_name or from_email},
                "to": [{"email": addr} for addr in message.to],
                "subject": message.subject,
                "textContent": message.body,
            }
            try:
                response = requests.post(
                    BREVO_SEND_URL,
                    json=payload,
                    headers={"api-key": api_key, "accept": "application/json"},
                    timeout=timeout,
                )
                response.raise_for_status()
                sent += 1
            except Exception:
                logger.exception("Brevo email send failed to %s", message.to)
                if not self.fail_silently:
                    raise
        return sent
