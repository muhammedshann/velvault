"""Transactional emails for purchases."""
import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_order_confirmation(order):
    """Email the buyer their order receipt.

    A failure is caught and logged so it never blocks the purchase — but it is
    logged (not silently swallowed) so a real delivery problem is visible.
    """
    lines = "\n".join(
        f"  - {item.title}  ({order.currency} {item.unit_price})" for item in order.items.all()
    )
    body = (
        f"Thanks for your purchase on VELVAULT!\n\n"
        f"Order #{order.id}\n"
        f"{lines}\n\n"
        f"Total: {order.currency} {order.total_amount}\n\n"
        f"Your files are ready in your library — log in and open “My purchases” to download "
        f"them anytime.\n\n"
        f"— VELVAULT"
    )
    try:
        send_mail(
            f"Your VELVAULT order #{order.id}",
            body,
            settings.DEFAULT_FROM_EMAIL,
            [order.buyer.email],
            fail_silently=False,
        )
        logger.info("Order confirmation email sent for order %s to %s", order.id, order.buyer.email)
    except Exception:
        logger.exception("Order confirmation email FAILED for order %s", order.id)
