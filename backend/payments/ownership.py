from django.contrib.auth import get_user_model
from django.db import transaction

from .models import Entitlement, Order


def grant_items(order, buyer):
    # Serialize grants for multiple purchases of the same product by one account.
    get_user_model().objects.select_for_update().get(pk=buyer.pk)
    for item in order.items.filter(product__isnull=False):
        Entitlement.objects.update_or_create(
            user=buyer, product_id=item.product_id,
            defaults={"seller_id": item.seller_id, "order_item": item, "revoked_at": None},
        )


@transaction.atomic
def claim_guest_orders(user):
    if not user.is_verified:
        return
    get_user_model().objects.select_for_update().get(pk=user.pk)
    orders = Order.objects.select_for_update().filter(
        buyer__isnull=True, guest_email__iexact=user.email, status=Order.STATUS_PAID,
    ).order_by("pk")
    for order in orders:
        order.buyer = user
        order.save(update_fields=["buyer"])
        grant_items(order, user)
