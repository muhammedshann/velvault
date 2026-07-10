"""Sends the short one-time codes by email.

During development the console email backend prints these to the terminal/log,
and we ALSO write them to a plain, human-readable file (DEV-EMAILS.txt) so the
code is always easy to find while building — see _write_dev_code below. Real
email delivery is switched on in Phase 6 by setting the email settings in .env.
"""
import logging
import threading
from pathlib import Path

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import EmailCode

logger = logging.getLogger(__name__)

DEV_CODES_FILE = Path(settings.BASE_DIR) / "DEV-EMAILS.txt"


def _deliver(subject, body, recipient):
    """Actually send one email, catching (and logging) any failure so a mail
    problem can never crash the web request."""
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [recipient], fail_silently=False)
    except Exception:
        logger.exception("Failed to send email to %s", recipient)


# Backends that "send" instantly with no network call — run these inline so
# local dev prints codes immediately and tests can read mail.outbox.
_INLINE_BACKENDS = ("console", "locmem", "dummy", "filebased")


def _dispatch(subject, body, recipient):
    """Send the email. A real backend (SMTP or the Brevo HTTPS API) runs in the
    background so a slow/blocked network call never stalls or times out the
    request; the console/in-memory backends (local dev + tests) run inline so
    codes print immediately and tests can read the outbox."""
    if any(kind in settings.EMAIL_BACKEND for kind in _INLINE_BACKENDS):
        _deliver(subject, body, recipient)
    else:
        threading.Thread(target=_deliver, args=(subject, body, recipient), daemon=True).start()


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
    _dispatch(subject, body, user.email)
    _write_dev_code(user, plain_code, purpose)
    _log_code(user, plain_code, purpose)


def _log_code(user, plain_code, purpose):
    """When email is off (console backend), print the code in a clear, easy-to-
    spot line so it can be read from the host's server logs."""
    if "console" not in settings.EMAIL_BACKEND:
        return
    label = "VERIFY" if purpose == EmailCode.PURPOSE_VERIFY else "PASSWORD RESET"
    print(
        f"\n>>> VELVAULT {label} CODE for {user.email}: {plain_code} "
        f"(expires in {EmailCode.LIFETIME_MINUTES} min) <<<\n",
        flush=True,
    )
