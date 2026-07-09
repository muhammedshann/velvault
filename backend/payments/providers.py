"""Payment-provider abstraction.

Everything in the app talks to `get_provider()` — NO other code knows which
gateway is in use. Adding Razorpay later = one new adapter here, nothing else
changes (see plan.md section 3).
"""
from django.conf import settings


class PaymentResult:
    def __init__(self, success, payment_id="", raw=None):
        self.success = success
        self.payment_id = payment_id
        self.raw = raw or {}


class BasePaymentProvider:
    name = "base"

    def create_order(self, order):
        """Return a dict the frontend needs to start payment."""
        raise NotImplementedError

    def verify_and_capture(self, order, payload):
        """Verify the payment payload and return a PaymentResult."""
        raise NotImplementedError


class MockPaymentProvider:
    """A built-in test gateway: no external account needed.

    Lets the whole order → payment → ownership flow work locally. `verify_and_capture`
    succeeds unless the frontend explicitly asks to simulate a failure.
    """

    name = "mock"

    def create_order(self, order):
        return {
            "provider": self.name,
            "provider_order_id": f"mock_order_{order.id}",
            "key_id": "",
            "amount": str(order.total_amount),
            "currency": order.currency,
        }

    def verify_and_capture(self, order, payload):
        if payload.get("simulate") == "fail":
            return PaymentResult(False, raw=payload)
        return PaymentResult(True, payment_id=f"mock_pay_{order.id}", raw=payload)


def get_provider():
    """Pick the live provider: Razorpay if its keys are set, otherwise the test one."""
    if getattr(settings, "RAZORPAY_KEY_ID", "") and getattr(settings, "RAZORPAY_KEY_SECRET", ""):
        from .razorpay_provider import RazorpayProvider

        return RazorpayProvider()
    return MockPaymentProvider()
