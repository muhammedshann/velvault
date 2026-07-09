"""Checkout flow tests (using the built-in test/mock provider)."""
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.test import override_settings
from rest_framework.test import APITestCase

from catalog.models import Product, ProductFile, Seller

from .models import DownloadLog, Entitlement, Order

User = get_user_model()


@override_settings(SCAN_FILES_ON_UPLOAD=False, RAZORPAY_KEY_ID="", RAZORPAY_KEY_SECRET="")
class CheckoutTests(APITestCase):
    def setUp(self):
        owner = User.objects.create_user(email="owner@example.com", password="x")
        self.seller = Seller.objects.create(user=owner, display_name="Owner")
        self.buyer = User.objects.create_user(email="buyer@example.com", password="x", is_verified=True)
        self.product = self._buyable("Cool Pack", price=12)

    def _buyable(self, title, price=10):
        p = Product.objects.create(title=title, seller=self.seller, status="published", price=price)
        f = ProductFile(product=p, seller=self.seller)
        f.blob = ContentFile(b"asset", name="a.zip")
        f.save()
        ProductFile.objects.filter(pk=f.pk).update(scan_status=ProductFile.SCAN_CLEAN)
        return p

    def test_checkout_requires_login(self):
        self.assertEqual(
            self.client.post("/api/checkout/", {"items": [self.product.id]}).status_code, 401
        )

    def test_checkout_then_confirm_grants_ownership(self):
        self.client.force_authenticate(self.buyer)
        resp = self.client.post("/api/checkout/", {"items": [self.product.id]}, format="json")
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertTrue(resp.data["is_test"])
        order_id = resp.data["order_id"]

        resp = self.client.post(f"/api/checkout/{order_id}/confirm/", {}, format="json")
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(resp.data["status"], "paid")

        self.assertTrue(
            Entitlement.objects.filter(
                user=self.buyer, product=self.product, revoked_at__isnull=True
            ).exists()
        )
        lib = self.client.get("/api/library/")
        self.assertEqual(lib.status_code, 200)
        self.assertIn(self.product.slug, [e["product_slug"] for e in lib.data])

        # The buyer gets an order-confirmation email.
        from django.core import mail

        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(str(order_id), mail.outbox[0].subject)
        self.assertEqual(mail.outbox[0].to, [self.buyer.email])

    def test_failed_payment_grants_nothing(self):
        self.client.force_authenticate(self.buyer)
        order_id = self.client.post(
            "/api/checkout/", {"items": [self.product.id]}, format="json"
        ).data["order_id"]
        resp = self.client.post(
            f"/api/checkout/{order_id}/confirm/", {"simulate": "fail"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(Entitlement.objects.filter(user=self.buyer, product=self.product).exists())
        self.assertEqual(Order.objects.get(id=order_id).status, "failed")

    def test_cannot_buy_unbuyable_products(self):
        draft = Product.objects.create(title="Draft", seller=self.seller, status="draft", price=5)
        pending = Product.objects.create(title="Scanning", seller=self.seller, status="published", price=5)
        f = ProductFile(product=pending, seller=self.seller)
        f.blob = ContentFile(b"x", name="b.zip")
        f.save()  # stays pending
        self.client.force_authenticate(self.buyer)
        resp = self.client.post(
            "/api/checkout/", {"items": [draft.id, pending.id]}, format="json"
        )
        self.assertEqual(resp.status_code, 400)

    def test_free_order_grants_instantly(self):
        free = self._buyable("Free Thing", price=0)
        self.client.force_authenticate(self.buyer)
        created = self.client.post("/api/checkout/", {"items": [free.id]}, format="json").data
        self.assertTrue(created["is_free"])
        resp = self.client.post(f"/api/checkout/{created['order_id']}/confirm/", {}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(Entitlement.objects.filter(user=self.buyer, product=free).exists())

    @override_settings(RAZORPAY_KEY_ID="rzp_test_x", RAZORPAY_KEY_SECRET="secret")
    def test_provider_switches_to_razorpay_when_keys_set(self):
        from payments.providers import get_provider

        self.assertEqual(get_provider().name, "razorpay")

    def test_config_reports_provider(self):
        resp = self.client.get("/api/payments/config/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("razorpay_enabled", resp.data)

    def test_confirm_is_idempotent(self):
        self.client.force_authenticate(self.buyer)
        order_id = self.client.post(
            "/api/checkout/", {"items": [self.product.id]}, format="json"
        ).data["order_id"]
        self.client.post(f"/api/checkout/{order_id}/confirm/", {}, format="json")
        self.client.post(f"/api/checkout/{order_id}/confirm/", {}, format="json")  # again
        self.assertEqual(
            Entitlement.objects.filter(user=self.buyer, product=self.product).count(), 1
        )

    def test_cannot_repurchase_an_owned_product(self):
        self.client.force_authenticate(self.buyer)
        # Buy it once.
        order_id = self.client.post(
            "/api/checkout/", {"items": [self.product.id]}, format="json"
        ).data["order_id"]
        self.client.post(f"/api/checkout/{order_id}/confirm/", {}, format="json")
        # A second checkout for the same product is refused.
        resp = self.client.post("/api/checkout/", {"items": [self.product.id]}, format="json")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("already own", resp.data["detail"])
        self.assertEqual(Order.objects.filter(buyer=self.buyer, status="pending").count(), 0)

    def test_remove_from_library(self):
        self.client.force_authenticate(self.buyer)
        order_id = self.client.post(
            "/api/checkout/", {"items": [self.product.id]}, format="json"
        ).data["order_id"]
        self.client.post(f"/api/checkout/{order_id}/confirm/", {}, format="json")
        ent = Entitlement.objects.get(user=self.buyer, product=self.product)
        # Remove it.
        r = self.client.delete(f"/api/library/{ent.id}/")
        self.assertEqual(r.status_code, 204)
        # Gone from the library and no longer owned.
        self.assertEqual(len(self.client.get("/api/library/").data), 0)
        self.assertNotIn(self.product.id, self.client.get("/api/my/owned/").data["product_ids"])
        # A stranger can't remove someone else's entitlement.
        other = User.objects.create_user(email="other_lib@example.com", password="x", is_verified=True)
        self.client.force_authenticate(other)
        self.assertEqual(self.client.delete(f"/api/library/{ent.id}/").status_code, 404)

    def test_my_owned_lists_purchased_ids(self):
        self.client.force_authenticate(self.buyer)
        before = self.client.get("/api/my/owned/").data["product_ids"]
        self.assertNotIn(self.product.id, before)
        order_id = self.client.post(
            "/api/checkout/", {"items": [self.product.id]}, format="json"
        ).data["order_id"]
        self.client.post(f"/api/checkout/{order_id}/confirm/", {}, format="json")
        after = self.client.get("/api/my/owned/").data["product_ids"]
        self.assertIn(self.product.id, after)


@override_settings(SCAN_FILES_ON_UPLOAD=False, RAZORPAY_KEY_ID="", RAZORPAY_KEY_SECRET="")
class AdminManagementTests(APITestCase):
    def setUp(self):
        owner = User.objects.create_user(email="mgr_owner@ex.com", password="x")
        self.seller = Seller.objects.create(user=owner, display_name="S")
        self.staff = User.objects.create_user(
            email="mgr_staff@ex.com", password="x", is_staff=True, is_verified=True
        )
        self.buyer = User.objects.create_user(email="mgr_buyer@ex.com", password="x", is_verified=True)
        self.product = Product.objects.create(
            title="P", seller=self.seller, status="published", price=100, currency="INR"
        )
        f = ProductFile(product=self.product, seller=self.seller)
        f.blob = ContentFile(b"x", name="a.zip")
        f.save()
        ProductFile.objects.filter(pk=f.pk).update(scan_status=ProductFile.SCAN_CLEAN)

    def _buy(self):
        self.client.force_authenticate(self.buyer)
        oid = self.client.post(
            "/api/checkout/", {"items": [self.product.id]}, format="json"
        ).data["order_id"]
        self.client.post(f"/api/checkout/{oid}/confirm/", {}, format="json")
        return oid

    def test_order_list_stats(self):
        self._buy()
        self.client.force_authenticate(self.staff)
        r = self.client.get("/api/admin/orders/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["stats"]["paid"], 1)
        self.assertEqual(r.data["stats"]["revenue"], "100.00")
        self.assertNotIn("refunded", r.data["stats"])

    def test_user_list_and_toggle_active(self):
        self._buy()
        self.client.force_authenticate(self.staff)
        r = self.client.get("/api/admin/users/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("stats", r.data)
        row = next(u for u in r.data["users"] if u["email"] == self.buyer.email)
        self.assertEqual(row["orders_count"], 1)
        self.assertEqual(row["total_spent"], "100.00")
        # Deactivate the buyer.
        r = self.client.post(f"/api/admin/users/{self.buyer.id}/toggle-active/")
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.data["is_active"])
        self.buyer.refresh_from_db()
        self.assertFalse(self.buyer.is_active)

    def test_cannot_deactivate_self_or_owner(self):
        superuser = User.objects.create_superuser(email="root@ex.com", password="x")
        self.client.force_authenticate(self.staff)
        self.assertEqual(
            self.client.post(f"/api/admin/users/{self.staff.id}/toggle-active/").status_code, 400
        )
        self.assertEqual(
            self.client.post(f"/api/admin/users/{superuser.id}/toggle-active/").status_code, 400
        )

    def test_admin_management_requires_staff(self):
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/admin/orders/").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/dashboard/").status_code, 403)

    def test_dashboard_aggregates(self):
        self._buy()
        self.client.force_authenticate(self.staff)
        r = self.client.get("/api/admin/dashboard/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["revenue"], "100.00")
        self.assertEqual(r.data["orders_paid"], 1)
        self.assertEqual(r.data["customers"], 1)
        self.assertEqual(len(r.data["revenue_series"]), 14)
        self.assertEqual(r.data["status_breakdown"]["paid"], 1)
        self.assertTrue(any(p["title"] == "P" for p in r.data["top_products"]))
        self.assertTrue(len(r.data["recent_orders"]) >= 1)


@override_settings(SCAN_FILES_ON_UPLOAD=False)
class DownloadTests(APITestCase):
    def setUp(self):
        owner = User.objects.create_user(email="owner2@example.com", password="x")
        self.seller = Seller.objects.create(user=owner, display_name="Owner2")
        self.buyer = User.objects.create_user(email="buyer2@example.com", password="x", is_verified=True)
        self.stranger = User.objects.create_user(email="stranger@example.com", password="x", is_verified=True)

        self.product = Product.objects.create(title="Downloadable", seller=self.seller, status="published")
        self.file = ProductFile(product=self.product, seller=self.seller)
        self.file.blob = ContentFile(b"the secret paid file bytes", name="asset.zip")
        self.file.save()
        ProductFile.objects.filter(pk=self.file.pk).update(scan_status=ProductFile.SCAN_CLEAN)
        self.file.refresh_from_db()
        # buyer owns it
        Entitlement.objects.create(user=self.buyer, product=self.product, seller=self.seller)

    def _token_url(self):
        self.client.force_authenticate(self.buyer)
        resp = self.client.post(f"/api/download/{self.file.id}/token/")
        self.assertEqual(resp.status_code, 200, resp.data)
        self.client.force_authenticate(None)
        return resp.data["download_url"]

    def test_owner_can_download(self):
        url = self._token_url()
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(b"".join(resp.streaming_content), b"the secret paid file bytes")
        self.assertIn("attachment", resp["Content-Disposition"])

    def test_non_owner_cannot_get_token(self):
        self.client.force_authenticate(self.stranger)
        self.assertEqual(self.client.post(f"/api/download/{self.file.id}/token/").status_code, 403)

    def test_download_without_token_is_blocked(self):
        self.assertEqual(self.client.get(f"/api/download/{self.file.id}/").status_code, 403)

    def test_forged_token_is_blocked(self):
        self.assertEqual(
            self.client.get(f"/api/download/{self.file.id}/?token=not-a-real-token").status_code, 403
        )

    def test_unscanned_file_cannot_be_tokened(self):
        pending = ProductFile(product=self.product, seller=self.seller)
        pending.blob = ContentFile(b"x", name="p.zip")
        pending.save()  # stays pending
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.post(f"/api/download/{pending.id}/token/").status_code, 403)

    @override_settings(DOWNLOAD_DAILY_LIMIT=1)
    def test_daily_rate_limit(self):
        url = self._token_url()
        self.assertEqual(self.client.get(url).status_code, 200)  # 1st ok
        self.assertEqual(self.client.get(url).status_code, 429)  # 2nd blocked
        self.assertEqual(DownloadLog.objects.filter(user=self.buyer).count(), 1)
