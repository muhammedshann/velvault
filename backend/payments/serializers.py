from rest_framework import serializers

from catalog.models import ProductFile

from .models import Entitlement, Order, OrderItem, Payment


class OrderItemSerializer(serializers.ModelSerializer):
    # default=None so a deleted product (SET_NULL) doesn't break serialization.
    product_slug = serializers.CharField(source="product.slug", read_only=True, default=None)

    class Meta:
        model = OrderItem
        fields = ["id", "title", "unit_price", "product_slug"]


class AdminPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ["id", "provider", "provider_payment_id", "amount", "status", "created_at"]
        read_only_fields = fields


class AdminOrderSerializer(serializers.ModelSerializer):
    """A row in the admin orders table."""

    buyer_email = serializers.SerializerMethodField()

    def get_buyer_email(self, obj):
        return obj.guest_email or obj.buyer.email
    buyer_name = serializers.CharField(source="buyer.full_name", read_only=True, default="Guest")
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "buyer_email",
            "buyer_name",
            "status",
            "provider",
            "total_amount",
            "currency",
            "item_count",
            "created_at",
        ]
        read_only_fields = fields

    def get_item_count(self, obj):
        return obj.items.count()


class AdminOrderDetailSerializer(AdminOrderSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    payments = AdminPaymentSerializer(many=True, read_only=True)

    class Meta(AdminOrderSerializer.Meta):
        fields = AdminOrderSerializer.Meta.fields + ["items", "payments"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "status",
            "provider",
            "provider_reference",
            "total_amount",
            "currency",
            "items",
            "created_at",
        ]


class EntitlementSerializer(serializers.ModelSerializer):
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    product_title = serializers.CharField(source="product.title", read_only=True)
    files = serializers.SerializerMethodField()

    class Meta:
        model = Entitlement
        fields = ["id", "product_slug", "product_title", "files", "granted_at"]

    def get_files(self, obj):
        # Only clean (scanned-safe) files are downloadable.
        clean = obj.product.files.filter(scan_status=ProductFile.SCAN_CLEAN)
        return [
            {
                "id": f.id,
                "filename": f.filename,
                "size_bytes": f.size_bytes,
                "mimetype": f.mimetype,
            }
            for f in clean
        ]
