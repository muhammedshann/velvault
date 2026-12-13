"""Checkout, payment confirmation, the buyer's library, config + webhook."""
import hashlib
import hmac
import json
from decimal import Decimal

from django.core import signing
from rest_framework import serializers
from django.conf import settings
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.api import _public_products

from .ownership import claim_guest_orders, grant_items
from .downloads import order_downloads
from .models import Entitlement, Order, OrderItem, Payment
from .providers import PaymentGatewayError, get_provider, paypal_enabled, razorpay_enabled
from .serializers import EntitlementSerializer, OrderSerializer


def _fulfill_order(order, payment_id="", raw=None):
    """Mark an order paid and grant the buyer ownership of each item. Idempotent."""
    Payment.objects.create(
        order=order,
        provider=order.provider,
        provider_payment_id=payment_id,
        amount=order.total_amount,
        status=Payment.STATUS_SUCCEEDED,
        raw_payload=raw or {},
    )
    order.status = Order.STATUS_PAID
    order.save(update_fields=["status"])
    if order.buyer_id:
        grant_items(order, order.buyer)
    from .emails import send_order_confirmation

    transaction.on_commit(lambda: send_order_confirmation(order), robust=True)


def checkout_result(order):
    return {**OrderSerializer(order).data, "downloads": order_downloads(order)}


CHECKOUT_SALT = "velvault.guest-checkout"


class PaymentsConfigView(APIView):
    """Tells the frontend which checkout to show (test vs real Razorpay)."""

    permission_classes = [AllowAny]

    def get(self, request):
        razorpay = razorpay_enabled()
        paypal = paypal_enabled()
        return Response(
            {
                "provider": "razorpay" if razorpay else ("paypal" if paypal else None),
                "razorpay_enabled": razorpay,
                "razorpay_test": razorpay and settings.RAZORPAY_KEY_ID.startswith("rzp_test_"),
                "paypal_enabled": paypal,
                "paypal_client_id": settings.PAYPAL_CLIENT_ID if paypal else "",
                "paypal_test": paypal and settings.PAYPAL_MODE == "sandbox",
            }
        )


class CheckoutView(APIView):
    """Create an order from the cart and start payment. """

    permission_classes = [AllowAny]

    def post(self, request):
        buyer = request.user if request.user.is_authenticated else None
        guest_email = ""
        if buyer is None:
            guest_email = serializers.EmailField(max_length=254).run_validation(request.data.get("email", "")).lower()
        else:
            claim_guest_orders(buyer)
        ids = request.data.get("items") or []
        products = list(_public_products().filter(id__in=ids))
        if not products:
            return Response({"detail": "No buyable products in your cart."}, status=400)

        # Never charge again for something the buyer already owns — drop those items.
        owned_ids = set(
            Entitlement.objects.filter(
                user=buyer,
                revoked_at__isnull=True,
                product_id__in=[p.id for p in products],
            ).values_list("product_id", flat=True)
        )
        products = [p for p in products if p.id not in owned_ids]
        if not products:
            return Response(
                {"detail": "You already own these — find them in your library."}, status=400
            )
        selected = request.data.get("provider")
        if selected is not None and selected not in ("razorpay", "paypal", "free"):
            return Response({"detail": "Select a supported payment method."}, status=400)
        is_free = all(p.price == 0 for p in products)
        currency = products[0].currency
        if selected == "paypal" and not is_free:
            if any(p.price > 0 and not p.usd_price for p in products):
                return Response({"detail": "Every paid item needs a USD price to use PayPal."}, status=400)
            prices = [p.usd_price if p.price > 0 else Decimal("0") for p in products]
            currency = "USD"
        elif not is_free and len({p.currency for p in products}) > 1:
            return Response({"detail": "All items must be in the same currency."}, status=400)
        else:
            prices = [p.price for p in products]

        total = sum(prices, Decimal("0"))
        quoted_total = request.data.get("expected_total")
        if quoted_total is not None and quoted_total != f"{total:.2f}":
            return Response({"detail": "Your cart price changed. Add the items again to review the updated total."}, status=409)
        provider = None if is_free else get_provider(selected)
        if not is_free and provider is None:
            return Response({"detail": "This payment method is currently unavailable."}, status=400)

        try:
            with transaction.atomic():
                order = Order.objects.create(
                    buyer=buyer, guest_email=guest_email,
                    provider="free" if is_free else provider.name,
                    currency=currency,
                    total_amount=total,
                )
                OrderItem.objects.bulk_create([
                    OrderItem(order=order, product=p, seller=p.seller, title=p.title, unit_price=price)
                    for p, price in zip(products, prices)
                ])
                if is_free:
                    info = {}
                    _fulfill_order(order, payment_id="free", raw={"free": True})
                else:
                    info = provider.create_order(order)
                    order.provider_reference = info.get("provider_order_id", "")
                    order.save(update_fields=["provider_reference"])
        except PaymentGatewayError:
            return Response({"detail": "Couldn't start payment. Please try again."}, status=502)

        return Response(
            {
                "order_id": order.id,
                "provider": order.provider,
                "is_free": is_free,
                "provider_order_id": info.get("provider_order_id", ""),
                "key_id": info.get("key_id", ""),
                "amount": info.get("amount", str(order.total_amount)),
                "currency": order.currency,
                "guest_token": signing.dumps(order.id, salt=CHECKOUT_SALT) if guest_email else None,
                "order": checkout_result(order),
            }
        )


class ConfirmView(APIView):
    """Verify the payment and grant ownership. """

    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request, order_id):
        orders = Order.objects.select_for_update()
        guest_token = request.data.get("guest_token")
        if guest_token:
            try:
                scope = signing.loads(guest_token, salt=CHECKOUT_SALT, max_age=3600)
            except signing.BadSignature:
                scope = None
            if scope != order_id:
                return Response({"detail": "Invalid or expired checkout."}, status=403)
            orders = orders.exclude(guest_email="")
        elif request.user.is_authenticated:
            orders = orders.filter(buyer=request.user)
        else:
            return Response({"detail": "Checkout authorization required."}, status=403)
        order = get_object_or_404(orders, id=order_id)
        if order.status == Order.STATUS_PAID:
            return Response(checkout_result(order))  # idempotent
        if order.status in (Order.STATUS_REFUNDED, Order.STATUS_CANCELLED):
            return Response({"detail": "This order can no longer be paid."}, status=409)

        # Free order — no gateway needed.
        if order.total_amount == 0:
            _fulfill_order(order, payment_id="free", raw={"free": True})
            return Response(checkout_result(order))

        provider = get_provider(order.provider)
        if provider is None:
            return Response({"detail": "This payment method is currently unavailable."}, status=503)
        try:
            result = provider.verify_and_capture(order, request.data or {})
        except PaymentGatewayError:
            return Response({"detail": "Couldn't confirm payment yet. Retry confirmation for this order."}, status=502)
        if result.pending:
            return Response({"detail": "Payment is pending. Check its status before trying to pay again."}, status=202)
        if not result.success:
            order.status = Order.STATUS_FAILED
            order.save(update_fields=["status"])
            Payment.objects.create(
                order=order,
                provider=order.provider,
                amount=order.total_amount,
                status=Payment.STATUS_FAILED,
                raw_payload=result.raw,
            )
            return Response(
                {"detail": "The payment could not be confirmed."}, status=400
            )

        _fulfill_order(order, payment_id=result.payment_id, raw=result.raw)
        return Response(checkout_result(order))


class LibraryView(APIView):
    """The products the logged-in user owns."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        claim_guest_orders(request.user)
        entitlements = Entitlement.objects.filter(
            user=request.user, revoked_at__isnull=True
        ).select_related("product")
        return Response(EntitlementSerializer(entitlements, many=True).data)


class RemoveFromLibraryView(APIView):
    """Let a buyer remove one purchase from their library (revokes the entitlement).

    Soft-delete: the record is kept but marked revoked, so it disappears from the
    library and the product becomes buyable again if they change their mind.
    """

    permission_classes = [IsAuthenticated]

    def delete(self, request, entitlement_id):
        from django.utils import timezone

        entitlement = get_object_or_404(
            Entitlement, id=entitlement_id, user=request.user, revoked_at__isnull=True
        )
        entitlement.revoked_at = timezone.now()
        entitlement.save(update_fields=["revoked_at"])
        return Response(status=204)


class MyOwnedView(APIView):
    """A lightweight list of product IDs the logged-in user owns.

    The storefront uses this to show an "Owned" state and hide the buy button,
    so a buyer is never offered to pay twice for the same product.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        claim_guest_orders(request.user)
        ids = list(
            Entitlement.objects.filter(
                user=request.user, revoked_at__isnull=True
            ).values_list("product_id", flat=True)
        )
        return Response({"product_ids": ids})


@csrf_exempt
@require_POST
@transaction.atomic
def razorpay_webhook(request):
    """Razorpay's server-to-server confirmation (a backstop to the browser flow).

    Only needed in production with a public URL; for local testing the browser
    flow already completes the order. Verifies the webhook signature, then
    fulfils the matching order idempotently.
    """
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    if not secret:
        return HttpResponse(status=400)
    signature = request.headers.get("X-Razorpay-Signature", "")
    expected = hmac.new(secret.encode(), request.body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return HttpResponse(status=400)
    try:
        event = json.loads(request.body)
    except Exception:
        return HttpResponse(status=400)

    if event.get("event") != "payment.captured":
        return HttpResponse(status=200)
    entity = (event.get("payload", {}).get("payment", {}) or {}).get("entity", {})
    our_order_id = (entity.get("notes", {}) or {}).get("order_id")
    if our_order_id:
        try:
            order = Order.objects.select_for_update().get(
                id=our_order_id, provider="razorpay", provider_reference=entity.get("order_id"),
            )
        except Order.DoesNotExist:
            return HttpResponse(status=200)
        if (
            order.status in (Order.STATUS_PENDING, Order.STATUS_FAILED)
            and entity.get("id") and entity.get("currency") == order.currency
            and entity.get("amount") == int(order.total_amount * 100)
        ):
            _fulfill_order(order, payment_id=entity.get("id", ""), raw=event)
    return HttpResponse(status=200)


@csrf_exempt
@require_POST
def paypal_webhook(request):
    provider = get_provider("paypal")
    if provider is None or not settings.PAYPAL_WEBHOOK_ID:
        return HttpResponse(status=503)
    try:
        event = json.loads(request.body)
        if not isinstance(event, dict) or not provider.valid_webhook(request.headers, event):
            return HttpResponse(status=400)
    except (ValueError, PaymentGatewayError) as exc:
        return HttpResponse(status=503 if isinstance(exc, PaymentGatewayError) else 400)
    if event.get("event_type") != "PAYMENT.CAPTURE.COMPLETED":
        return HttpResponse(status=200)

    capture = event.get("resource") or {}
    related = (capture.get("supplementary_data") or {}).get("related_ids") or {}
    reference = related.get("order_id")
    if not reference:
        return HttpResponse(status=400)
    with transaction.atomic():
        order = Order.objects.select_for_update().filter(provider="paypal", provider_reference=reference).first()
        if order and order.status in (Order.STATUS_PENDING, Order.STATUS_FAILED):
            if not provider.completed_capture(order, capture):
                return HttpResponse(status=400)
            _fulfill_order(order, payment_id=capture["id"], raw=capture)
    return HttpResponse(status=200)
