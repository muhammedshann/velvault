"""Admin user management: list + stats, detail, and activate/deactivate."""
from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import AdminUserSerializer

User = get_user_model()

PAID = "paid"


def _user_stats():
    qs = User.objects.all()
    return {
        "total": qs.count(),
        "verified": qs.filter(is_verified=True).count(),
        "active": qs.filter(is_active=True).count(),
        "staff": qs.filter(is_staff=True).count(),
    }


def _annotated_users():
    return User.objects.annotate(
        paid_orders=Count("orders", filter=Q(orders__status=PAID), distinct=True),
        spent=Sum("orders__total_amount", filter=Q(orders__status=PAID, orders__currency="INR")),
        spent_usd=Sum("orders__total_amount", filter=Q(orders__status=PAID, orders__currency="USD")),
    ).order_by("-date_joined")


class AdminUserListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        qs = _annotated_users()
        q = request.GET.get("q")
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(full_name__icontains=q))
        return Response(
            {"users": AdminUserSerializer(qs, many=True).data, "stats": _user_stats()}
        )


class AdminUserDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, user_id):
        from payments.models import Entitlement, Order
        from payments.serializers import AdminOrderSerializer

        user = get_object_or_404(_annotated_users(), id=user_id)
        orders = Order.objects.filter(buyer=user).select_related("buyer").prefetch_related("items")
        owned = Entitlement.objects.filter(user=user, revoked_at__isnull=True).count()
        data = AdminUserSerializer(user).data
        data["orders"] = AdminOrderSerializer(orders, many=True).data
        data["owned_products"] = owned
        return Response(data)


class AdminUserToggleActiveView(APIView):
    """Activate or deactivate a user. Owners (superusers) and yourself are protected."""

    permission_classes = [IsAdminUser]

    def post(self, request, user_id):
        target = get_object_or_404(User, id=user_id)
        if target.id == request.user.id:
            return Response({"detail": "You can't deactivate your own account."}, status=400)
        if target.is_superuser:
            return Response({"detail": "You can't deactivate an owner account."}, status=400)
        target.is_active = not target.is_active
        target.save(update_fields=["is_active"])
        return Response({"id": target.id, "is_active": target.is_active})
