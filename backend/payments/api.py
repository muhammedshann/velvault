"""Checkout, payment confirmation, the buyer's library, config + webhook."""
import hashlib
import hmac
import json
from decimal import Decimal

from django.conf import settings
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.api import _public_products

from .models import Entitlement, Order, OrderItem, Payment
from .providers import get_provider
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
    for item in order.items.all():
        Entitlement.objects.get_or_create(
            user=order.buyer,
            product=item.product,
            defaults={"seller": item.seller, "order_item": item},
        )
    from .emails import send_order_confirmation

    send_order_confirmation(order)  # fail_silently — never blocks the purchase


class PaymentsConfigView(APIView):
    """Tells the frontend which checkout to show (test vs real Razorpay)."""

    permission_classes = [AllowAny]

    def get(self, request):
        provider = get_provider()
        return Response(
            {"provider": provider.name, "razorpay_enabled": provider.name == "razorpay"}
        )


class CheckoutView(APIView):
    """Create an order from the cart and start payment. Login required."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        ids = request.data.get("items") or []
        products = list(_public_products().filter(id__in=ids))
        if not products:
            return Response({"detail": "No buyable products in your cart."}, status=400)

        # Never charge again for something the buyer already owns — drop those items.
        owned_ids = set(
            Entitlement.objects.filter(
                user=request.user,
                revoked_at__isnull=True,
                product_id__in=[p.id for p in products],
            ).values_list("product_id", flat=True)
        )
        products = [p for p in products if p.id not in owned_ids]
        if not products:
            return Response(
                {"detail": "You already own these — find them in your library."}, status=400
            )
        if len({p.currency for p in products}) > 1:
            return Response({"detail": "All items must be in the same currency."}, status=400)

        total = sum((p.price for p in products), Decimal("0"))
        provider = get_provider()
        order = Order.objects.create(
            buyer=request.user,
            provider=provider.name,
            currency=products[0].currency,
            total_amount=total,
            status=Order.STATUS_PENDING,
        )
        for p in products:
            OrderItem.objects.create(
                order=order, product=p, seller=p.seller, title=p.title, unit_price=p.price
            )

        is_free = order.total_amount == 0
        # Free orders (and the mock provider) skip the gateway.
        info = {"provider": provider.name} if is_free else provider.create_order(order)
        order.provider = info.get("provider", provider.name)
        order.provider_reference = info.get("provider_order_id", "")
        order.save(update_fields=["provider", "provider_reference"])

        return Response(
            {
                "order_id": order.id,
                "provider": order.provider,
                "is_free": is_free,
                "is_test": order.provider == "mock",
                "provider_order_id": info.get("provider_order_id", ""),
                "key_id": info.get("key_id", ""),
                "amount": info.get("amount", str(order.total_amount)),
                "currency": order.currency,
                "order": OrderSerializer(order).data,
            }
        )


class ConfirmView(APIView):
    """Verify the payment and grant ownership. Login required."""

    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        order = get_object_or_404(Order, id=order_id, buyer=request.user)
        if order.status == Order.STATUS_PAID:
            return Response(OrderSerializer(order).data)  # idempotent

        # Free order — no gateway needed.
        if order.total_amount == 0:
            _fulfill_order(order, payment_id="free", raw={"free": True})
            return Response(OrderSerializer(order).data)

        provider = get_provider()
        result = provider.verify_and_capture(order, request.data or {})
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
                {"detail": "Payment was not successful. You have not been charged."}, status=400
            )

        _fulfill_order(order, payment_id=result.payment_id, raw=result.raw)
        return Response(OrderSerializer(order).data)


class LibraryView(APIView):
    """The products the logged-in user owns."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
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
        ids = list(
            Entitlement.objects.filter(
                user=request.user, revoked_at__isnull=True
            ).values_list("product_id", flat=True)
        )
        return Response({"product_ids": ids})


@csrf_exempt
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

    entity = (event.get("payload", {}).get("payment", {}) or {}).get("entity", {})
    our_order_id = (entity.get("notes", {}) or {}).get("order_id")
    if our_order_id:
        try:
            order = Order.objects.get(id=our_order_id)
        except Order.DoesNotExist:
            return HttpResponse(status=200)
        if order.status != Order.STATUS_PAID:
            _fulfill_order(order, payment_id=entity.get("id", ""), raw=event)
    return HttpResponse(status=200)
