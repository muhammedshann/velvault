"""PayPal Orders v2 adapter for digital goods."""
from decimal import Decimal, InvalidOperation

import requests
from django.conf import settings

from .providers import PaymentGatewayError, PaymentResult


class PayPalProvider:
    name = "paypal"

    def __init__(self):
        self.base = (
            "https://api-m.paypal.com" if settings.PAYPAL_MODE == "live"
            else "https://api-m.sandbox.paypal.com"
        )
        self.access_token = None

    def _request(self, method, path, payload=None, request_id=None, allow_unprocessable=False):
        try:
            if self.access_token is None:
                token = requests.post(
                    f"{self.base}/v1/oauth2/token",
                    auth=(settings.PAYPAL_CLIENT_ID, settings.PAYPAL_CLIENT_SECRET),
                    data={"grant_type": "client_credentials"},
                    timeout=10,
                )
                token.raise_for_status()
                self.access_token = token.json()["access_token"]
            headers = {"Authorization": f"Bearer {self.access_token}"}
            if request_id:
                headers["PayPal-Request-Id"] = request_id
            response = requests.request(
                method, f"{self.base}{path}", headers=headers, json=payload, timeout=10,
            )
            if response.status_code == 422 and allow_unprocessable:
                return None
            response.raise_for_status()
            return response.json()
        except (requests.RequestException, KeyError, ValueError) as exc:
            raise PaymentGatewayError("PayPal did not return a usable response.") from exc

    def create_order(self, order):
        data = self._request("POST", "/v2/checkout/orders", {
            "intent": "CAPTURE",
            "purchase_units": [{
                "reference_id": str(order.pk),
                "amount": {"currency_code": order.currency, "value": f"{order.total_amount:.2f}"},
            }],
            "payment_source": {"paypal": {"experience_context": {"shipping_preference": "NO_SHIPPING"}}},
        }, request_id=f"velvault-create-{order.pk}")
        if not data.get("id"):
            raise PaymentGatewayError("PayPal did not return an order ID.")
        return {"provider_order_id": data["id"]}

    @staticmethod
    def completed_capture(order, capture):
        amount = capture.get("amount") or {}
        try:
            exact_amount = Decimal(amount.get("value", "")) == order.total_amount
        except (InvalidOperation, TypeError):
            exact_amount = False
        return (
            capture.get("status") == "COMPLETED" and bool(capture.get("id"))
            and amount.get("currency_code") == order.currency and exact_amount
        )

    def verify_and_capture(self, order, payload):
        if not order.provider_reference or payload.get("paypal_order_id") != order.provider_reference:
            return PaymentResult(False)
        path = f"/v2/checkout/orders/{order.provider_reference}"
        data = self._request(
            "POST", f"{path}/capture", {}, request_id=f"velvault-capture-{order.pk}",
            allow_unprocessable=True,
        )
        if data is None:
            # A retry after PayPal captured an earlier request can return 422.
            data = self._request("GET", path)
        units = data.get("purchase_units", [])
        if data.get("id") != order.provider_reference or len(units) != 1:
            return PaymentResult(False)
        unit = units[0]
        if unit.get("reference_id") != str(order.pk):
            return PaymentResult(False)
        captures = (unit.get("payments") or {}).get("captures", [])
        if len(captures) != 1:
            return PaymentResult(False, pending=data.get("status") == "APPROVED")
        capture = captures[0]
        if self.completed_capture(order, capture):
            return PaymentResult(True, payment_id=capture["id"], raw=capture)
        return PaymentResult(False, pending=capture.get("status") == "PENDING")

    def valid_webhook(self, headers, event):
        fields = {
            "auth_algo": "PAYPAL-AUTH-ALGO",
            "cert_url": "PAYPAL-CERT-URL",
            "transmission_id": "PAYPAL-TRANSMISSION-ID",
            "transmission_sig": "PAYPAL-TRANSMISSION-SIG",
            "transmission_time": "PAYPAL-TRANSMISSION-TIME",
        }
        payload = {field: headers.get(header) for field, header in fields.items()}
        if not settings.PAYPAL_WEBHOOK_ID or not all(payload.values()):
            return False
        payload.update(webhook_id=settings.PAYPAL_WEBHOOK_ID, webhook_event=event)
        result = self._request("POST", "/v1/notifications/verify-webhook-signature", payload)
        return result.get("verification_status") == "SUCCESS"
