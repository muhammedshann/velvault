"""Transactional emails for purchases."""
import logging
import threading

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
    body = (
        f"Thanks for your purchase on VELVAULT!\n\n"
        f"Order #{order.id}\n"
        f"{lines}\n\n"
        f"Total: {order.currency} {order.total_amount}\n\n"
        f"Your files are ready in your library — log in and open “My purchases” to download "
        f"them anytime.\n\n"
        f"— VELVAULT"
    )
    subject = f"Your VELVAULT order #{order.id}"
    recipient = order.buyer.email
    # A real backend (SMTP or the Brevo HTTPS API) sends in the background so a
    # slow network call never stalls the checkout response. The console/in-memory
    # backends (dev + tests) send inline.
    inline = ("console", "locmem", "dummy", "filebased")
    if any(kind in settings.EMAIL_BACKEND for kind in inline):
        _deliver(subject, body, recipient, order.id)
    else:
        threading.Thread(
            target=_deliver, args=(subject, body, recipient, order.id), daemon=True
        ).start()
