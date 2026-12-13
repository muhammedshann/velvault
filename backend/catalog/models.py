"""Catalog models: Seller, Product, and the downloadable File(s) each product holds.

`seller_id` is present on every seller-scoped row from day one, so opening the
store to more sellers later is "insert new Seller rows", not a schema rebuild
(see plan.md section 5).
"""
import hashlib
import mimetypes
import os

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils.text import slugify

from .storage import DatabaseStorage


class StoredBlob(models.Model):
    """The raw bytes of one file, stored in the database (via DatabaseStorage)."""

    key = models.CharField(max_length=500, unique=True)
    data = models.BinaryField()
    size = models.PositiveBigIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.key


class Seller(models.Model):
    """A seller. Exactly one row in v1 (the founder); first-class for the future."""

    KYC_PENDING = "pending"
    KYC_VERIFIED = "verified"
    KYC_CHOICES = [(KYC_PENDING, "Pending"), (KYC_VERIFIED, "Verified")]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="seller_profile"
    )
    display_name = models.CharField(max_length=150)
    payout_provider_ref = models.CharField(max_length=255, blank=True)
    kyc_status = models.CharField(max_length=20, choices=KYC_CHOICES, default=KYC_PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.display_name


def default_seller_id():
    """The founder's seller row — used to auto-assign products in single-seller v1."""
    seller = Seller.objects.order_by("id").first()
    return seller.id if seller else None


def cover_upload_key(instance, filename):
    """Namespaced key for a product's PUBLIC cover image."""
    return f"sellers/{instance.seller_id}/products/{instance.id}/cover/{filename}"


class Product(models.Model):
    TYPE_CHOICES = [
        ("pdf", "PDF"),
        ("ebook", "Ebook"),
        ("image", "Image"),
        ("video", "Video"),
        ("zip", "Zip / bundle"),
        ("template", "Template"),
        ("source_code", "Source code"),
        ("design_asset", "Design asset"),
        ("audio", "Audio"),
    ]
    STATUS_DRAFT = "draft"
    STATUS_PUBLISHED = "published"
    STATUS_ARCHIVED = "archived"
    STATUS_CHOICES = [
        (STATUS_DRAFT, "Draft"),
        (STATUS_PUBLISHED, "Published"),
        (STATUS_ARCHIVED, "Archived"),
    ]

    seller = models.ForeignKey(Seller, on_delete=models.CASCADE, related_name="products")
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)
    cover_image = models.ImageField(
        storage=DatabaseStorage(),
        upload_to=cover_upload_key,
        blank=True,
        null=True,
        help_text="Public preview image shown on the storefront (not the downloadable file).",
    )
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    usd_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(0)], verbose_name="USD price",
    )
    currency = models.CharField(max_length=3, default="INR")
    product_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="pdf")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(usd_price__isnull=True)
                    | models.Q(price=0, usd_price=0)
                    | models.Q(price__gt=0, usd_price__gt=0)
                ),
                name="catalog_product_usd_price_matches_free_status",
                violation_error_message="Set both prices to zero for free products. Use a positive USD price for paid products.",
            ),
        ]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.seller_id:
            self.seller_id = default_seller_id()
        if not self.slug:
            base = slugify(self.title)[:200] or "product"
            slug = base
            i = 2
            while Product.objects.exclude(pk=self.pk).filter(slug=slug).exists():
                slug = f"{base}-{i}"
                i += 1
            self.slug = slug
        super().save(*args, **kwargs)

    @property
    def primary_cover(self):
        """The first gallery image, used as the main preview. None if there are none."""
        return self.covers.first()

    @property
    def has_any_cover(self):
        return self.covers.exists() or bool(self.cover_image)


def product_cover_key(instance, filename):
    """Namespaced key for one image in a product's PUBLIC cover gallery."""
    return f"sellers/{instance.product.seller_id}/products/{instance.product_id}/covers/{filename}"


class ProductCover(models.Model):
    """One public preview image in a product's cover gallery (a product may have several).

    The image with the lowest `sort_order` is the primary cover shown on cards.
    """

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="covers")
    image = models.ImageField(storage=DatabaseStorage(), upload_to=product_cover_key)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return f"cover #{self.pk} of {self.product_id}"


def file_upload_key(instance, filename):
    """Namespaced key: sellers/{seller}/products/{product}/{filename}."""
    return f"sellers/{instance.seller_id}/products/{instance.product_id}/{filename}"


class ProductFile(models.Model):
    """One downloadable file belonging to a product (a product can have several)."""

    SCAN_PENDING = "pending"
    SCAN_CLEAN = "clean"
    SCAN_QUARANTINED = "quarantined"
    SCAN_CHOICES = [
        (SCAN_PENDING, "Pending scan"),
        (SCAN_CLEAN, "Clean"),
        (SCAN_QUARANTINED, "Quarantined"),
    ]

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="files")
    seller = models.ForeignKey(Seller, on_delete=models.CASCADE, related_name="files")
    blob = models.FileField(storage=DatabaseStorage(), upload_to=file_upload_key)
    filename = models.CharField(max_length=255, blank=True)
    mimetype = models.CharField(max_length=150, blank=True)
    size_bytes = models.PositiveBigIntegerField(default=0)
    checksum = models.CharField(max_length=64, blank=True, help_text="SHA-256 of the file bytes")
    scan_status = models.CharField(max_length=20, choices=SCAN_CHOICES, default=SCAN_PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "File"

    def __str__(self):
        return self.filename or (self.blob.name if self.blob else f"file #{self.pk}")

    @property
    def is_buyable(self):
        return self.scan_status == self.SCAN_CLEAN

    def save(self, *args, **kwargs):
        # Keep the denormalized seller in sync with the product.
        if self.product_id and not self.seller_id:
            self.seller_id = self.product.seller_id

        # On a fresh upload, capture size / checksum / type from the bytes.
        if self.blob and not self.checksum:
            try:
                self.blob.open("rb")
            except Exception:
                pass
            try:
                self.blob.seek(0)
            except Exception:
                pass
            data = self.blob.read()
            self.blob.seek(0)
            self.size_bytes = len(data)
            self.checksum = hashlib.sha256(data).hexdigest()
            if not self.filename:
                self.filename = os.path.basename(self.blob.name)
            self.mimetype = mimetypes.guess_type(self.filename)[0] or "application/octet-stream"
            # A newly uploaded file must be (re)scanned before it can be sold.
            self.scan_status = self.SCAN_PENDING

        super().save(*args, **kwargs)
