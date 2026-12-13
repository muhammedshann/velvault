"""Tests for the staff-only admin API that powers the custom back-office."""
import io
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Product, ProductFile, Seller

User = get_user_model()


@override_settings(SCAN_FILES_ON_UPLOAD=False)
class AdminApiTests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_superuser(email="boss@example.com", password="x")
        self.seller = Seller.objects.create(user=self.staff, display_name="Boss")

    def test_requires_staff(self):
        # Anonymous -> 401
        self.assertEqual(self.client.get("/api/admin/products/").status_code, 401)
        # Logged-in but NOT staff -> 403
        normal = User.objects.create_user(email="normal@example.com", password="x", is_verified=True)
        self.client.force_authenticate(normal)
        self.assertEqual(self.client.get("/api/admin/products/").status_code, 403)

    def test_can_delete_a_purchased_product(self):
        """A product that's been ordered must still be deletable (was a 500 via
        the PROTECTed OrderItem.product FK). Order history is kept via snapshot."""
        from payments.models import Order, OrderItem

        self.client.force_authenticate(self.staff)
        product = Product.objects.create(title="Sold Thing", seller=self.seller, price=10)
        order = Order.objects.create(buyer=self.staff, provider="mock", status="paid", total_amount=10)
        item = OrderItem.objects.create(
            order=order, product=product, seller=self.seller, title="Sold Thing", unit_price=10
        )
        resp = self.client.delete(f"/api/admin/products/{product.id}/")
        self.assertEqual(resp.status_code, 204, getattr(resp, "data", None))
        self.assertFalse(Product.objects.filter(id=product.id).exists())
        # The order item survives (product set to null, snapshot title intact).
        item.refresh_from_db()
        self.assertIsNone(item.product_id)
        self.assertEqual(item.title, "Sold Thing")

    def test_product_crud_and_stats(self):
        self.client.force_authenticate(self.staff)

        # Create
        resp = self.client.post(
            "/api/admin/products/",
            {"title": "Pro Pack", "description": "d", "price": "20.00", "currency": "USD",
             "product_type": "zip", "status": "draft"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.data)
        pid = resp.data["id"]
        self.assertEqual(resp.data["slug"], "pro-pack")

        # List
        resp = self.client.get("/api/admin/products/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)

        # Publishing needs a cover + a file first.
        self.client.post(
            f"/api/admin/products/{pid}/covers/", {"covers": self._png("c.png")}, format="multipart"
        )
        self.client.post(
            f"/api/admin/products/{pid}/files/",
            {"file": SimpleUploadedFile("a.zip", b"data", content_type="application/zip")},
            format="multipart",
        )
        # Update (publish it)
        resp = self.client.patch(f"/api/admin/products/{pid}/", {"status": "published"}, format="json")
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Product.objects.get(pk=pid).status, "published")

        # Stats reflect it
        resp = self.client.get("/api/admin/stats/")
        self.assertEqual(resp.data["products"], 1)
        self.assertEqual(resp.data["published"], 1)

    def test_admin_can_set_update_and_clear_usd_price(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post(
            "/api/admin/products/",
            {"title": "Dual-price Pack", "price": "399.00", "usd_price": "5.99"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["usd_price"], "5.99")
        url = f"/api/admin/products/{response.data['id']}/"

        response = self.client.patch(url, {"usd_price": "6.49"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["price"], "399.00")
        self.assertEqual(self.client.get(url).data["usd_price"], "6.49")

        for invalid_price in ("0.00", "-1.00"):
            response = self.client.patch(url, {"usd_price": invalid_price}, format="json")
            self.assertEqual(response.status_code, 400, response.data)

        response = self.client.patch(url, {"usd_price": None}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertIsNone(self.client.get(url).data["usd_price"])

    def test_file_upload_and_delete(self):
        self.client.force_authenticate(self.staff)
        product = Product.objects.create(title="Has files", seller=self.seller, product_type="image")

        upload = SimpleUploadedFile("art.png", b"\x89PNG fake image bytes", content_type="image/png")
        resp = self.client.post(
            f"/api/admin/products/{product.id}/files/", {"file": upload}, format="multipart"
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.data)
        self.assertEqual(resp.data["filename"], "art.png")
        self.assertEqual(resp.data["scan_status"], "pending")
        file_id = resp.data["id"]
        self.assertEqual(product.files.count(), 1)

        # Delete it
        resp = self.client.delete(f"/api/admin/files/{file_id}/")
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(product.files.count(), 0)

    @patch("catalog.scanning.scan_bytes", return_value=("clean", None))
    def test_rescan_updates_status(self, _mock_scan):
        self.client.force_authenticate(self.staff)
        product = Product.objects.create(title="Rescan Me", seller=self.seller)
        f = ProductFile(product=product, seller=self.seller)
        f.blob = ContentFile(b"data", name="a.zip")
        f.save()  # stays pending (SCAN_FILES_ON_UPLOAD=False on this test class)
        self.assertEqual(f.scan_status, "pending")

        resp = self.client.post(f"/api/admin/files/{f.id}/rescan/")
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(resp.data["scan_status"], "clean")

    def _png(self, name="c.png", color="green"):
        from PIL import Image

        buf = io.BytesIO()
        Image.new("RGB", (20, 20), color).save(buf, format="PNG")
        return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")

    def test_cover_gallery_upload_multiple_and_reject_non_image(self):
        self.client.force_authenticate(self.staff)
        product = Product.objects.create(title="Cover Me", seller=self.seller)

        # Upload two covers at once.
        resp = self.client.post(
            f"/api/admin/products/{product.id}/covers/",
            {"covers": [self._png("a.png"), self._png("b.png", "blue")]},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(len(resp.data["covers"]), 2)
        self.assertEqual(product.covers.count(), 2)

        # A non-image is rejected.
        bad = SimpleUploadedFile("c.txt", b"not an image", content_type="text/plain")
        resp = self.client.post(
            f"/api/admin/products/{product.id}/covers/", {"covers": bad}, format="multipart"
        )
        self.assertEqual(resp.status_code, 400)

    def test_cover_delete_and_set_primary(self):
        self.client.force_authenticate(self.staff)
        product = Product.objects.create(title="Gallery", seller=self.seller)
        self.client.post(
            f"/api/admin/products/{product.id}/covers/",
            {"covers": [self._png("a.png"), self._png("b.png", "blue")]},
            format="multipart",
        )
        first, second = list(product.covers.all())
        # Make the second one primary.
        resp = self.client.post(f"/api/admin/covers/{second.id}/primary/")
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(product.covers.first().id, second.id)
        # Delete a cover.
        resp = self.client.delete(f"/api/admin/covers/{first.id}/")
        self.assertEqual(resp.status_code, 204)
        self.assertEqual(product.covers.count(), 1)

    def test_cannot_publish_without_cover_and_files(self):
        self.client.force_authenticate(self.staff)
        p = Product.objects.create(title="Pub Me", seller=self.seller, product_type="image")
        # No cover, no files → publish refused.
        r = self.client.patch(f"/api/admin/products/{p.id}/", {"status": "published"}, format="json")
        self.assertEqual(r.status_code, 400)
        # Cover only → still refused (needs a file too).
        self.client.post(
            f"/api/admin/products/{p.id}/covers/", {"covers": self._png("c.png")}, format="multipart"
        )
        r = self.client.patch(f"/api/admin/products/{p.id}/", {"status": "published"}, format="json")
        self.assertEqual(r.status_code, 400)
        # Cover + file → publish allowed.
        self.client.post(
            f"/api/admin/products/{p.id}/files/", {"file": self._png("f.png")}, format="multipart"
        )
        r = self.client.patch(f"/api/admin/products/{p.id}/", {"status": "published"}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["status"], "published")

    def test_upload_wrong_file_type_is_rejected(self):
        self.client.force_authenticate(self.staff)
        # An IMAGE product should refuse a PDF.
        product = Product.objects.create(
            title="Photos", seller=self.seller, product_type="image"
        )
        pdf = SimpleUploadedFile("doc.pdf", b"%PDF-1.4 fake", content_type="application/pdf")
        resp = self.client.post(
            f"/api/admin/products/{product.id}/files/", {"file": pdf}, format="multipart"
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("image", resp.data["detail"].lower())
        # But it accepts an image.
        resp = self.client.post(
            f"/api/admin/products/{product.id}/files/",
            {"file": self._png("photo.png")},
            format="multipart",
        )
        self.assertEqual(resp.status_code, 201, resp.data)


@override_settings(SCAN_FILES_ON_UPLOAD=False)
class PublicProductApiTests(APITestCase):
    """Public storefront: no login, only fully-scanned products, no scan status leaked."""

    def setUp(self):
        user = User.objects.create_user(email="pub@example.com", password="x")
        self.seller = Seller.objects.create(user=user, display_name="Pub Seller")

    def _clean_file(self, product):
        f = ProductFile(product=product, seller=self.seller)
        f.blob = ContentFile(b"deliverable bytes", name="asset.zip")
        f.save()
        ProductFile.objects.filter(pk=f.pk).update(scan_status=ProductFile.SCAN_CLEAN)
        return f

    def _pending_file(self, product):
        f = ProductFile(product=product, seller=self.seller)
        f.blob = ContentFile(b"x", name="a.zip")
        f.save()  # stays pending (SCAN_FILES_ON_UPLOAD=False)
        return f

    def _set_cover(self, product):
        from PIL import Image

        buf = io.BytesIO()
        Image.new("RGB", (30, 30), "red").save(buf, format="PNG")
        product.cover_image = ContentFile(buf.getvalue(), name="cover.png")
        product.save(update_fields=["cover_image"])

    def test_only_fully_scanned_products_are_public(self):
        ready = Product.objects.create(title="Ready One", seller=self.seller, status="published")
        self._clean_file(ready)
        # draft (even if clean) -> hidden
        self._clean_file(
            Product.objects.create(title="Draft", seller=self.seller, status="draft")
        )
        # published but a file still pending -> hidden
        self._pending_file(
            Product.objects.create(title="Scanning", seller=self.seller, status="published")
        )
        # published with no files -> hidden
        Product.objects.create(title="Empty", seller=self.seller, status="published")

        titles = [p["title"] for p in self.client.get("/api/products/").data]
        self.assertEqual(titles, ["Ready One"])

    def test_detail_public_and_hides_scan_status(self):
        p = Product.objects.create(title="Detail Me", seller=self.seller, status="published")
        self._clean_file(p)
        resp = self.client.get(f"/api/products/{p.slug}/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["seller_name"], "Pub Seller")
        self.assertNotIn("scan_status", resp.data["files"][0])  # no scan status leaked

    def test_pending_or_draft_detail_is_hidden(self):
        scanning = Product.objects.create(title="Scanning", seller=self.seller, status="published")
        self._pending_file(scanning)
        self.assertEqual(self.client.get(f"/api/products/{scanning.slug}/").status_code, 404)
        draft = Product.objects.create(title="Secret", seller=self.seller, status="draft")
        self._clean_file(draft)
        self.assertEqual(self.client.get(f"/api/products/{draft.slug}/").status_code, 404)

    def test_cover_preview_returns_jpeg(self):
        p = Product.objects.create(title="Has Cover", seller=self.seller, status="published")
        self._set_cover(p)
        resp = self.client.get(f"/api/products/{p.slug}/preview/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["Content-Type"], "image/jpeg")

    def test_preview_404_without_cover(self):
        p = Product.objects.create(title="No Cover", seller=self.seller, status="published")
        self.assertEqual(self.client.get(f"/api/products/{p.slug}/preview/").status_code, 404)
