"""Orders, payments and entitlements.

An `Entitlement` is the record that a user OWNS a product — it's what the secure
download endpoint checks. Orders store their chosen gateway independently of
the library entitlement, and free orders grant the same access.
"""
from django.conf import settings
from django.db import models


class Order(models.Model):
    STATUS_PENDING = "pending"
    STATUS_PAID = "paid"
    STATUS_FAILED = "failed"
    STATUS_CANCELLED = "cancelled"
    STATUS_REFUNDED = "refunded"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_PAID, "Paid"),
        (STATUS_FAILED, "Failed"),
        (STATUS_CANCELLED, "Cancelled"),
        (STATUS_REFUNDED, "Refunded"),
    ]

    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True, related_name="orders")
    guest_email = models.EmailField(blank=True, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    provider = models.CharField(max_length=30, blank=True)
    provider_reference = models.CharField(max_length=255, blank=True)  # gateway's order id
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, default="USD")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order #{self.pk} ({self.status})"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    # SET_NULL (not PROTECT) so an admin can delete a product without wiping order
    # history — the `title`/`unit_price` snapshot below preserves what was bought.
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="order_items"
    )
    seller = models.ForeignKey("catalog.Seller", on_delete=models.PROTECT, related_name="order_items")
    title = models.CharField(max_length=200)  # snapshot of the product title at purchase
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self):
        return self.title


class Payment(models.Model):
    STATUS_SUCCEEDED = "succeeded"
    STATUS_FAILED = "failed"
    STATUS_REFUNDED = "refunded"
    STATUS_CHOICES = [
        (STATUS_SUCCEEDED, "Succeeded"),
        (STATUS_FAILED, "Failed"),
        (STATUS_REFUNDED, "Refunded"),
    ]

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="payments")
    provider = models.CharField(max_length=30, blank=True)
    provider_payment_id = models.CharField(max_length=255, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES)
    raw_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Payment {self.provider_payment_id or self.pk} ({self.status})"


class Entitlement(models.Model):
    """Grants a user access to a product. This is what the download endpoint checks."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="entitlements")
    product = models.ForeignKey("catalog.Product", on_delete=models.CASCADE, related_name="entitlements")
    seller = models.ForeignKey("catalog.Seller", on_delete=models.PROTECT, related_name="entitlements")
    order_item = models.ForeignKey(
        OrderItem, on_delete=models.SET_NULL, null=True, blank=True, related_name="entitlement"
    )
    granted_at = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["user", "product"])]
        ordering = ["-granted_at"]

    def __str__(self):
        return f"{self.user} owns {self.product}"

    @property
    def is_active(self):
        return self.revoked_at is None


class DownloadLog(models.Model):
    """One row per download request — supports rate-limiting and abuse review."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, related_name="download_logs")
    order = models.ForeignKey(Order, on_delete=models.CASCADE, null=True, blank=True)
    product_file = models.ForeignKey(
        "catalog.ProductFile", on_delete=models.CASCADE, related_name="download_logs"
    )
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["user", "product_file", "created_at"])]
        ordering = ["-created_at"]
