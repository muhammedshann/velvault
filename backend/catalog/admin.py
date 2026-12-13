"""Admin control panel for the catalog: sellers, products, and their files."""
from django.contrib import admin

from .models import Product, ProductFile, Seller


class ProductFileInline(admin.StackedInline):
    """Upload files directly on the product page."""

    model = ProductFile
    extra = 1
    fields = ["blob", "filename", "mimetype", "size_bytes", "checksum", "scan_status", "created_at"]
    readonly_fields = ["filename", "mimetype", "size_bytes", "checksum", "scan_status", "created_at"]


@admin.register(Seller)
class SellerAdmin(admin.ModelAdmin):
    list_display = ["display_name", "user", "kyc_status", "created_at"]
    search_fields = ["display_name", "user__email"]
    readonly_fields = ["created_at"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["title", "price", "currency", "usd_price", "product_type", "status", "file_count", "created_at"]
    list_filter = ["status", "product_type", "currency"]
    search_fields = ["title", "description", "slug"]
    prepopulated_fields = {"slug": ("title",)}
    exclude = ["seller"]  # auto-assigned to the founder in single-seller v1
    inlines = [ProductFileInline]

    @admin.display(description="Files")
    def file_count(self, obj):
        return obj.files.count()


@admin.register(ProductFile)
class ProductFileAdmin(admin.ModelAdmin):
    list_display = ["__str__", "product", "seller", "size_bytes", "scan_status", "created_at"]
    list_filter = ["scan_status"]
    search_fields = ["filename", "product__title"]
    readonly_fields = ["seller", "filename", "mimetype", "size_bytes", "checksum", "created_at"]
