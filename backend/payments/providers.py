"""Payment-provider selection and gateway results."""
from django.conf import settings


class PaymentResult:
    def __init__(self, success, payment_id="", raw=None, pending=False):
        self.success = success
        self.payment_id = payment_id
        self.raw = raw or {}
        self.pending = pending


class PaymentGatewayError(Exception):
    """The gateway could not give us a reliable answer."""


class BasePaymentProvider:
    name = "base"

    def create_order(self, order):
        """Return a dict the frontend needs to start payment."""
        raise NotImplementedError

    def verify_and_capture(self, order, payload):
        """Verify the payment payload and return a PaymentResult."""
        raise NotImplementedError


def razorpay_enabled():
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)


def paypal_enabled():
    return bool(
        settings.PAYPAL_MODE in {"sandbox", "live"}
        and settings.PAYPAL_CLIENT_ID and settings.PAYPAL_CLIENT_SECRET
    )


def get_provider(name=None):
    """Resolve the selected or stored gateway, with the old default for existing clients."""
    if name in (None, "razorpay") and razorpay_enabled():
        from .razorpay_provider import RazorpayProvider

        return RazorpayProvider()
    if name == "paypal" and paypal_enabled():
        from .paypal_provider import PayPalProvider

        return PayPalProvider()
