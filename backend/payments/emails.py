"""Transactional emails for purchases."""
import logging
from .downloads import order_downloads

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def _deliver(subject, body, recipient, order_id):
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [recipient], fail_silently=False)
        logger.info("Order confirmation email sent for order %s to %s", order_id, recipient)
    except Exception:
        logger.exception("Order confirmation email FAILED for order %s", order_id)


def send_order_confirmation(order):
    """Email the buyer their order receipt.

    A failure is caught and logged so it never blocks the purchase — but it is
    logged (not silently swallowed) so a real delivery problem is visible.
    """
    lines = "\n".join(
        f"  - {item.title}  ({order.currency} {item.unit_price})" for item in order.items.all()
    )
    links = "\n".join(f"{f['name']}: {settings.PUBLIC_API_URL}{f['url']}" for f in order_downloads(order))
    body = (
        f"Thanks for your purchase on VELVAULT!\n\n"
        f"Order #{order.id}\n"
        f"{lines}\n\n"
        f"Total: {order.currency} {order.total_amount}\n\n"
        f"Download your files (links valid for 7 days):\n{links}\n\n"
        f"For library access, sign in or create an account and verify this email address.\n\n"
        f"— VELVAULT"
    )
    subject = f"Your VELVAULT order #{order.id}"
    recipient = order.guest_email or order.buyer.email
    _deliver(subject, body, recipient, order.id)
