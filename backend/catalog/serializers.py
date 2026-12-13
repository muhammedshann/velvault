"""Turns catalog data into JSON for the admin API and the public storefront."""
from rest_framework import serializers

from .models import Product, ProductCover, ProductFile


class ProductCoverSerializer(serializers.ModelSerializer):
    """One cover image in the gallery — its id + the public preview URL."""

    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductCover
        fields = ["id", "sort_order", "url"]
        read_only_fields = fields

    def get_url(self, obj):
        return f"/api/covers/{obj.id}/preview/"


class ProductFileSerializer(serializers.ModelSerializer):
    """Admin view of a file — includes scan status (admin only)."""

    class Meta:
        model = ProductFile
        fields = ["id", "filename", "mimetype", "size_bytes", "checksum", "scan_status", "created_at"]
        read_only_fields = fields


class ProductSerializer(serializers.ModelSerializer):
    """Admin product serializer (staff back-office)."""

    files = ProductFileSerializer(many=True, read_only=True)
    covers = ProductCoverSerializer(many=True, read_only=True)
    file_count = serializers.SerializerMethodField()
    has_cover = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "title",
            "slug",
            "description",
            "price",
            "usd_price",
            "currency",
            "product_type",
            "status",
            "file_count",
            "has_cover",
            "covers",
            "files",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "file_count", "has_cover", "covers", "files", "created_at", "updated_at"]

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", 0))
        usd_price = attrs.get("usd_price", getattr(self.instance, "usd_price", None))
        if usd_price is not None and not (price == usd_price == 0 or price > 0 and usd_price > 0):
            raise serializers.ValidationError({
                "usd_price": "Set both prices to zero for free products. Use a positive USD price for paid products.",
            })

        # A product can only be PUBLISHED once it has a cover image and a file.
        status = attrs.get("status", getattr(self.instance, "status", Product.STATUS_DRAFT))
        if status == Product.STATUS_PUBLISHED:
            if self.instance is None:
                raise serializers.ValidationError(
                    {"status": "Save the product as a draft first, then add a cover image and "
                               "at least one file before publishing."}
                )
            if not self.instance.has_any_cover:
                raise serializers.ValidationError(
                    {"status": "Add at least one cover image before publishing this product."}
                )
            if not self.instance.files.exists():
                raise serializers.ValidationError(
                    {"status": "Upload at least one file before publishing this product."}
                )
        return attrs

    def get_file_count(self, obj):
        return obj.files.count()

    def get_has_cover(self, obj):
        return obj.has_any_cover


class PublicProductFileSerializer(serializers.ModelSerializer):
    """Public view of a file — what's included, but NO scan status (admin only)."""

    class Meta:
        model = ProductFile
        fields = ["id", "filename", "mimetype", "size_bytes"]
        read_only_fields = fields


class PublicProductSerializer(serializers.ModelSerializer):
    """Product data exposed to the public storefront (no private fields, no scan status)."""

    files = PublicProductFileSerializer(many=True, read_only=True)
    covers = ProductCoverSerializer(many=True, read_only=True)
    seller_name = serializers.CharField(source="seller.display_name", read_only=True)
    has_cover = serializers.SerializerMethodField()
    # Annotated onto the queryset in catalog/api.py::_public_products() — not
    # real model fields, so they're declared explicitly here.
    average_rating = serializers.FloatField(read_only=True, default=None)
    review_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Product
        fields = [
            "id",
            "slug",
            "title",
            "description",
            "price",
            "usd_price",
            "currency",
            "product_type",
            "seller_name",
            "has_cover",
            "covers",
            "files",
            "average_rating",
            "review_count",
            "created_at",
        ]
        read_only_fields = fields

    def get_has_cover(self, obj):
        return obj.has_any_cover
