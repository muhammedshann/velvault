"""Sends the short one-time codes by email.

During development the console email backend prints these to the terminal/log,
and we ALSO write them to a plain, human-readable file (DEV-EMAILS.txt) so the
code is always easy to find while building — see _write_dev_code below. Real
email delivery is switched on in Phase 6 by setting the email settings in .env.
"""
from pathlib import Path

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import EmailCode

DEV_CODES_FILE = Path(settings.BASE_DIR) / "DEV-EMAILS.txt"


def _write_dev_code(user, plain_code, purpose):
    """Append the code to an easy-to-read file. DEBUG (local dev) only."""
    if not settings.DEBUG:
        return
    label = "VERIFY" if purpose == EmailCode.PURPOSE_VERIFY else "RESET "
    stamp = timezone.now().strftime("%Y-%m-%d %H:%M:%S")
    try:
        with open(DEV_CODES_FILE, "a", encoding="utf-8") as f:
            f.write(f"[{stamp} UTC]  {label}  {user.email}  ->  code: {plain_code}\n")
    except OSError:
        pass  # never let a logging convenience break the real flow


def send_code_email(user, plain_code, purpose):
    if purpose == EmailCode.PURPOSE_VERIFY:
        subject = "Verify your VELVAULT email"
        body = (
            f"Welcome to VELVAULT!\n\n"
            f"Your email verification code is: {plain_code}\n\n"
            f"It expires in {EmailCode.LIFETIME_MINUTES} minutes."
        )
    else:
        subject = "Reset your VELVAULT password"
        body = (
            f"We received a request to reset your VELVAULT password.\n\n"
            f"Your reset code is: {plain_code}\n\n"
            f"It expires in {EmailCode.LIFETIME_MINUTES} minutes. "
            f"If you didn't ask for this, you can ignore this email."
        )
    send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email])
    _write_dev_code(user, plain_code, purpose)
