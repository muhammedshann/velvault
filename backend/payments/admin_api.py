"""Admin order management + dashboard: stats and dashboard aggregates."""
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce, Lower, TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Order, OrderItem
from .serializers import AdminOrderDetailSerializer, AdminOrderSerializer


def _revenue_totals(paid):
    totals = paid.aggregate(
        inr=Sum("total_amount", filter=Q(currency="INR")),
        usd=Sum("total_amount", filter=Q(currency="USD")),
    )
    return {"revenue": f"{totals['inr'] or 0:.2f}", "revenue_usd": f"{totals['usd'] or 0:.2f}"}


def _order_stats():
    qs = Order.objects.all()
    paid = qs.filter(status=Order.STATUS_PAID)
    return {
        "total": qs.count(),
        "paid": paid.count(),
        "pending": qs.filter(status=Order.STATUS_PENDING).count(),
        "failed": qs.filter(status=Order.STATUS_FAILED).count(),
        **_revenue_totals(paid),
    }


class AdminOrderListView(APIView):
    """List orders (optionally filtered by ?status=) plus headline stats."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        qs = Order.objects.select_related("buyer").prefetch_related("items")
        status_filter = request.GET.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return Response(
            {"orders": AdminOrderSerializer(qs, many=True).data, "stats": _order_stats()}
        )


class AdminOrderDetailView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request, order_id):
        order = get_object_or_404(
            Order.objects.select_related("buyer").prefetch_related("items", "payments"),
            id=order_id,
        )
        return Response(AdminOrderDetailSerializer(order).data)


def _revenue_series(days=14):
    """Revenue + order count per day for the last `days` days (gaps filled with 0)."""
    start = (timezone.now() - timedelta(days=days - 1)).date()
    rows = (
        Order.objects.filter(status=Order.STATUS_PAID, created_at__date__gte=start)
        .annotate(d=TruncDate("created_at"))
        .values("d")
        .annotate(rev=Sum("total_amount", filter=Q(currency="INR")), n=Count("id"))
    )
    by_day = {r["d"]: r for r in rows}
    series = []
    for i in range(days):
        day = start + timedelta(days=i)
        r = by_day.get(day)
        series.append(
            {
                "label": day.strftime("%b %d"),
                "revenue": float(r["rev"] or 0) if r else 0,
                "orders": r["n"] if r else 0,
            }
        )
    return series


class AdminDashboardView(APIView):
    """Everything the dashboard shows: headline stats, charts, and recent activity."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        from catalog.models import Product, ProductFile
        from support.models import SupportThread

        paid = Order.objects.filter(status=Order.STATUS_PAID)
        averages = paid.aggregate(inr_total=Sum("total_amount", filter=Q(currency="INR")),
                                  inr_orders=Count("id", filter=Q(currency="INR")))
        orders_paid = paid.count()
        customers = paid.order_by().annotate(customer=Lower(Coalesce("buyer__email", "guest_email"))).values("customer").distinct().count()
        avg_order = averages["inr_total"] / averages["inr_orders"] if averages["inr_orders"] else Decimal("0")

        # Support conversations awaiting a reply (last message is from the user).
        support_open = sum(
            1
            for t in SupportThread.objects.prefetch_related("messages")
            if (m := t.messages.last()) and not m.is_from_staff
        )

        status_breakdown = {
            s: Order.objects.filter(status=s).count()
            for s in [Order.STATUS_PAID, Order.STATUS_PENDING, Order.STATUS_FAILED]
        }

        top_products = list(
            OrderItem.objects.filter(order__status=Order.STATUS_PAID, order__currency="INR")
            .values("title")
            .annotate(revenue=Sum("unit_price"), sales=Count("id"))
            .order_by("-revenue")[:5]
        )
        for tp in top_products:
            tp["revenue"] = float(tp["revenue"] or 0)

        recent = (
            Order.objects.select_related("buyer").prefetch_related("items").order_by("-created_at")[:6]
        )

        return Response(
            {
                **_revenue_totals(paid),
                "orders_paid": orders_paid,
                "customers": customers,
                "avg_order_value": str(round(avg_order, 2)),
                "products_published": Product.objects.filter(
                    status=Product.STATUS_PUBLISHED
                ).count(),
                "pending_scans": ProductFile.objects.filter(
                    scan_status=ProductFile.SCAN_PENDING
                ).count(),
                "support_open": support_open,
                "revenue_series": _revenue_series(14),
                "status_breakdown": status_breakdown,
                "top_products": top_products,
                "recent_orders": AdminOrderSerializer(recent, many=True).data,
            }
        )
