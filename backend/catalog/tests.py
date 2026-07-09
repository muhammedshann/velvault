"""Tests for the catalog: product creation, file storage in the DB, multi-seller readiness."""
import hashlib

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings

from .models import Product, ProductFile, Seller, StoredBlob

User = get_user_model()


@override_settings(SCAN_FILES_ON_UPLOAD=False)
class CatalogTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="seller@example.com", password="S3cur3Pass!", is_verified=True
        )
        self.seller = Seller.objects.create(
            user=self.user, display_name="Test Seller", kyc_status="verified"
        )

    def test_product_auto_assigns_seller_and_slug(self):
        # No seller passed -> auto-assigns the (only) seller, and builds a slug.
        p = Product.objects.create(title="My Cool PDF", price=9)
        self.assertEqual(p.seller_id, self.seller.id)
        self.assertEqual(p.slug, "my-cool-pdf")

    def test_duplicate_titles_get_unique_slugs(self):
        a = Product.objects.create(title="Same Name", seller=self.seller)
        b = Product.objects.create(title="Same Name", seller=self.seller)
        self.assertNotEqual(a.slug, b.slug)

    def test_file_upload_stores_bytes_and_metadata_in_db(self):
        product = Product.objects.create(title="Bundle", seller=self.seller, price=5)
        content = b"hello world - these are the file bytes"

        f = ProductFile(product=product, seller=self.seller)
        f.blob = ContentFile(content, name="sample.pdf")
        f.save()

        # Metadata captured from the bytes
        self.assertEqual(f.size_bytes, len(content))
        self.assertEqual(f.checksum, hashlib.sha256(content).hexdigest())
        self.assertEqual(f.mimetype, "application/pdf")
        self.assertEqual(f.filename, "sample.pdf")
        # New uploads must be scanned before they can be sold
        self.assertEqual(f.scan_status, ProductFile.SCAN_PENDING)
        self.assertFalse(f.is_buyable)

        # Bytes really landed in the database, under the namespaced key
        self.assertTrue(f.blob.name.startswith(f"sellers/{self.seller.id}/products/{product.id}/"))
        blob = StoredBlob.objects.get(key=f.blob.name)
        self.assertEqual(bytes(blob.data), content)

        # And we can read them back through the storage layer
        f.refresh_from_db()
        self.assertEqual(f.blob.open("rb").read(), content)

    def test_marking_clean_makes_it_buyable(self):
        product = Product.objects.create(title="Doc", seller=self.seller)
        f = ProductFile(product=product, seller=self.seller)
        f.blob = ContentFile(b"data", name="doc.txt")
        f.save()
        self.assertFalse(f.is_buyable)
        f.scan_status = ProductFile.SCAN_CLEAN
        f.save()
        self.assertTrue(f.is_buyable)

    def test_multi_seller_ready_without_code_changes(self):
        # Insert a SECOND seller + product; existing queries must handle it as-is.
        user2 = User.objects.create_user(email="second@example.com", password="x", is_verified=True)
        seller2 = Seller.objects.create(user=user2, display_name="Second Seller")
        p1 = Product.objects.create(title="From seller one", seller=self.seller)
        p2 = Product.objects.create(title="From seller two", seller=seller2)

        self.assertEqual(Product.objects.filter(seller=self.seller).count(), 1)
        self.assertEqual(Product.objects.filter(seller=seller2).count(), 1)
        self.assertEqual(p1.seller_id, self.seller.id)
        self.assertEqual(p2.seller_id, seller2.id)


@override_settings(SCAN_FILES_ON_UPLOAD=False)
class AdminUploadTests(TestCase):
    """Drives the real admin 'add product + upload file' form."""

    def setUp(self):
        self.admin = User.objects.create_superuser(email="admin@example.com", password="AdminPass!123")
        self.seller = Seller.objects.create(user=self.admin, display_name="Admin Seller")
        self.client = Client()
        self.client.force_login(self.admin)

    def test_add_page_and_upload_flow(self):
        # The add page renders (proves the file-inline admin config is valid)
        self.assertEqual(self.client.get("/admin/catalog/product/add/").status_code, 200)

        upload = SimpleUploadedFile(
            "guide.pdf", b"%PDF-1.4 pretend pdf bytes", content_type="application/pdf"
        )
        data = {
            "title": "Admin Guide",
            "slug": "",
            "description": "A helpful guide",
            "price": "12.00",
            "currency": "USD",
            "product_type": "pdf",
            "status": "draft",
            "files-TOTAL_FORMS": "1",
            "files-INITIAL_FORMS": "0",
            "files-MIN_NUM_FORMS": "0",
            "files-MAX_NUM_FORMS": "1000",
            "files-0-id": "",
            "files-0-blob": upload,
        }
        resp = self.client.post("/admin/catalog/product/add/", data)
        self.assertEqual(resp.status_code, 302, resp.content[:600])  # redirect = saved

        product = Product.objects.get(title="Admin Guide")
        self.assertEqual(product.seller_id, self.seller.id)  # auto-assigned
        self.assertEqual(product.files.count(), 1)

        f = product.files.first()
        self.assertEqual(f.filename, "guide.pdf")
        self.assertEqual(f.mimetype, "application/pdf")
        self.assertTrue(f.checksum)
        self.assertEqual(f.scan_status, ProductFile.SCAN_PENDING)
        self.assertTrue(f.blob.name.startswith(f"sellers/{self.seller.id}/products/{product.id}/"))

        # The change page (which shows the uploaded file) also renders cleanly
        self.assertEqual(
            self.client.get(f"/admin/catalog/product/{product.id}/change/").status_code, 200
        )
