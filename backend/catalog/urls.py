"""Admin API routes (mounted under /api/admin/)."""
from django.urls import path
from rest_framework.routers import DefaultRouter

from . import api

router = DefaultRouter()
router.register("products", api.ProductViewSet, basename="admin-product")

urlpatterns = [
    path("stats/", api.AdminStatsView.as_view(), name="admin-stats"),
    path("products/<int:product_id>/files/", api.ProductFileUploadView.as_view(), name="admin-file-upload"),
    path("products/<int:product_id>/covers/", api.ProductCoversView.as_view(), name="admin-covers"),
    path("covers/<int:cover_id>/", api.ProductCoverDeleteView.as_view(), name="admin-cover-delete"),
    path("covers/<int:cover_id>/primary/", api.ProductCoverPrimaryView.as_view(), name="admin-cover-primary"),
    path("files/<int:file_id>/", api.ProductFileDeleteView.as_view(), name="admin-file-delete"),
    path("files/<int:file_id>/rescan/", api.ProductFileRescanView.as_view(), name="admin-file-rescan"),
] + router.urls
