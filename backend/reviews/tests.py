from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.test import override_settings
from rest_framework.test import APITestCase

from catalog.models import Product, ProductFile, Seller
from payments.models import Entitlement

from .models import Review

User = get_user_model()


@override_settings(SCAN_FILES_ON_UPLOAD=False)
class ReviewTests(APITestCase):
    def setUp(self):
        owner = User.objects.create_user(email="rev_owner@ex.com", password="x")
        self.seller = Seller.objects.create(user=owner, display_name="S")
        self.buyer = User.objects.create_user(email="rev_buyer@ex.com", password="x", is_verified=True)
        self.stranger = User.objects.create_user(
            email="rev_stranger@ex.com", password="x", is_verified=True
        )
        self.product = Product.objects.create(
            title="Reviewable", seller=self.seller, status="published", price=10
        )
        f = ProductFile(product=self.product, seller=self.seller)
        f.blob = ContentFile(b"x", name="a.zip")
        f.save()
        ProductFile.objects.filter(pk=f.pk).update(scan_status=ProductFile.SCAN_CLEAN)
        Entitlement.objects.create(user=self.buyer, product=self.product, seller=self.seller)

    def test_anyone_can_list_reviews(self):
        Review.objects.create(product=self.product, user=self.buyer, rating=5, body="Great!")
        resp = self.client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["review_count"], 1)
        self.assertEqual(resp.data["average_rating"], 5.0)
        self.assertEqual(len(resp.data["reviews"]), 1)
        self.assertEqual(resp.data["reviews"][0]["rating"], 5)

    def test_non_owner_cannot_review(self):
        self.client.force_authenticate(self.stranger)
        resp = self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/", {"rating": 4}, format="json"
        )
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(Review.objects.count(), 0)

    def test_anonymous_cannot_review(self):
        resp = self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/", {"rating": 4}, format="json"
        )
        self.assertEqual(resp.status_code, 401)

    def test_owner_can_review_and_resubmitting_updates_it(self):
        self.client.force_authenticate(self.buyer)
        resp = self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/",
            {"rating": 3, "body": "It's okay"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(Review.objects.count(), 1)

        # Submitting again for the same product updates the SAME review, not a new one.
        resp = self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/",
            {"rating": 5, "body": "Actually great"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200, resp.data)
        self.assertEqual(Review.objects.count(), 1)
        review = Review.objects.get(product=self.product, user=self.buyer)
        self.assertEqual(review.rating, 5)
        self.assertEqual(review.body, "Actually great")

    def test_rating_must_be_1_to_5(self):
        self.client.force_authenticate(self.buyer)
        resp = self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/", {"rating": 7}, format="json"
        )
        self.assertEqual(resp.status_code, 400)

    def test_can_review_flag_reflects_purchase_and_existing_review(self):
        # Stranger: hasn't purchased -> can't review.
        self.client.force_authenticate(self.stranger)
        resp = self.client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertFalse(resp.data["can_review"])

        # Buyer: purchased and hasn't reviewed yet -> can review.
        self.client.force_authenticate(self.buyer)
        resp = self.client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertTrue(resp.data["can_review"])
        self.assertIsNone(resp.data["my_review"])

        # After reviewing, can_review flips off and my_review is populated.
        self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/", {"rating": 4}, format="json"
        )
        resp = self.client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertFalse(resp.data["can_review"])
        self.assertEqual(resp.data["my_review"]["rating"], 4)

    def test_owner_can_delete_own_review(self):
        self.client.force_authenticate(self.buyer)
        self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/", {"rating": 4}, format="json"
        )
        resp = self.client.delete(f"/api/products/{self.product.slug}/reviews/mine/")
        self.assertEqual(resp.status_code, 204)
        self.assertEqual(Review.objects.count(), 0)

    def test_revoked_entitlement_cannot_review(self):
        ent = Entitlement.objects.get(user=self.buyer, product=self.product)
        from django.utils import timezone

        ent.revoked_at = timezone.now()
        ent.save(update_fields=["revoked_at"])

        self.client.force_authenticate(self.buyer)
        resp = self.client.post(
            f"/api/products/{self.product.slug}/reviews/mine/", {"rating": 4}, format="json"
        )
        self.assertEqual(resp.status_code, 403)

    def test_product_list_exposes_rating_aggregate(self):
        Review.objects.create(product=self.product, user=self.buyer, rating=5)
        resp = self.client.get("/api/products/")
        self.assertEqual(resp.status_code, 200)
        row = next(p for p in resp.data if p["slug"] == self.product.slug)
        self.assertEqual(row["average_rating"], 5.0)
        self.assertEqual(row["review_count"], 1)
