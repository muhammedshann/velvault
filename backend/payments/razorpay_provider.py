"""Razorpay adapter — one implementation of the PaymentProvider interface.

Test-mode flow: we create a Razorpay Order, the frontend opens Razorpay Checkout,
and on success we verify the payment signature here before granting ownership.
Nothing outside this file knows the gateway is Razorpay.
"""
from decimal import Decimal

import razorpay
from django.conf import settings

from .providers import PaymentResult


def _to_minor_units(amount, _currency):
    """Razorpay wants the amount in the smallest unit (paise for INR, cents for USD)."""
    return int((Decimal(str(amount)) * 100).quantize(Decimal("1")))


class RazorpayProvider:
    name = "razorpay"

    def __init__(self):
        self.client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )

    def create_order(self, order):
        rp_order = self.client.order.create(
            {
                "amount": _to_minor_units(order.total_amount, order.currency),
                "currency": order.currency,
                "receipt": f"order_{order.id}",
                "notes": {"order_id": str(order.id)},
            }
        )
        return {
            "provider": self.name,
            "provider_order_id": rp_order["id"],
            "key_id": settings.RAZORPAY_KEY_ID,
            "amount": rp_order["amount"],  # minor units, for Razorpay Checkout
            "currency": order.currency,
        }

    def verify_and_capture(self, order, payload):
        params = {
            "razorpay_order_id": payload.get("razorpay_order_id", ""),
            "razorpay_payment_id": payload.get("razorpay_payment_id", ""),
            "razorpay_signature": payload.get("razorpay_signature", ""),
        }
        if not order.provider_reference or params["razorpay_order_id"] != order.provider_reference:
            return PaymentResult(False)
        try:
            self.client.utility.verify_payment_signature(params)
        except Exception:
            return PaymentResult(False, raw=payload)
        return PaymentResult(True, payment_id=params["razorpay_payment_id"], raw=payload)
