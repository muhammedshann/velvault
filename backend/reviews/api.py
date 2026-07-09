"""Product reviews: anyone can read them; only a verified buyer can leave one."""
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Product
from payments.models import Entitlement

from .models import Review
from .serializers import ReviewSerializer, ReviewWriteSerializer


def _owns_product(user, product):
    """True if the user has an active (non-revoked) purchase of this product."""
    return Entitlement.objects.filter(
        user=user, product=product, revoked_at__isnull=True
    ).exists()


class ProductReviewListView(APIView):
    """Public: every review for a product, the average rating, and (if logged
    in) whether THIS user can leave one."""

    permission_classes = [AllowAny]

    def get(self, request, slug):
        product = get_object_or_404(Product, slug=slug)
        reviews = product.reviews.select_related("user").order_by("-created_at")
        agg = reviews.aggregate(avg=Avg("rating"), count=Count("id"))

        my_review = None
        can_review = False
        if request.user.is_authenticated:
            mine = reviews.filter(user=request.user).first()
            my_review = ReviewSerializer(mine).data if mine else None
            can_review = mine is None and _owns_product(request.user, product)

        return Response(
            {
                "average_rating": round(agg["avg"], 2) if agg["avg"] is not None else None,
                "review_count": agg["count"],
                "reviews": ReviewSerializer(reviews, many=True).data,
                "my_review": my_review,
                "can_review": can_review,
            }
        )


class ProductReviewSubmitView(APIView):
    """Logged-in buyer: leave a review for a product they own (or edit it by
    submitting again — one review per person per product)."""

    permission_classes = [IsAuthenticated]

    def post(self, request, slug):
        product = get_object_or_404(Product, slug=slug)
        if not _owns_product(request.user, product):
            return Response(
                {"detail": "Only people who've purchased this product can review it."},
                status=403,
            )
        existing = Review.objects.filter(product=product, user=request.user).first()
        serializer = ReviewWriteSerializer(existing, data=request.data, partial=bool(existing))
        serializer.is_valid(raise_exception=True)
        review = serializer.save(product=product, user=request.user)
        return Response(ReviewSerializer(review).data, status=200 if existing else 201)

    def delete(self, request, slug):
        product = get_object_or_404(Product, slug=slug)
        Review.objects.filter(product=product, user=request.user).delete()
        return Response(status=204)
