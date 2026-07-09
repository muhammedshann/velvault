"""Admin views for orders, payments and entitlements (sales back-office)."""
from django.contrib import admin

from .models import DownloadLog, Entitlement, Order, OrderItem, Payment


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ["product", "seller", "title", "unit_price"]
    can_delete = False


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 0
    readonly_fields = ["provider", "provider_payment_id", "amount", "status", "created_at"]
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["id", "buyer", "status", "total_amount", "currency", "provider", "created_at"]
    list_filter = ["status", "provider", "currency"]
    search_fields = ["buyer__email", "provider_reference"]
    readonly_fields = ["buyer", "provider", "provider_reference", "total_amount", "currency", "created_at", "updated_at"]
    inlines = [OrderItemInline, PaymentInline]


@admin.register(Entitlement)
class EntitlementAdmin(admin.ModelAdmin):
    list_display = ["id", "user", "product", "seller", "granted_at", "revoked_at"]
    list_filter = ["seller"]
    search_fields = ["user__email", "product__title"]
    readonly_fields = ["user", "product", "seller", "order_item", "granted_at"]


@admin.register(DownloadLog)
class DownloadLogAdmin(admin.ModelAdmin):
    list_display = ["id", "user", "product_file", "ip_address", "created_at"]
    search_fields = ["user__email", "product_file__filename"]
    readonly_fields = ["user", "product_file", "ip_address", "created_at"]

    def has_add_permission(self, request):
        return False
