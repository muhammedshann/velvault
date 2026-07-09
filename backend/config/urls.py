"""
URL configuration for config project.

Routes web addresses to the code that handles them.
"""
from django.contrib import admin
from django.db import connection
from django.urls import include, path
from rest_framework.decorators import api_view
from rest_framework.response import Response

from catalog.api import PublicProductDetail, PublicProductList, cover_preview, product_preview
from accounts.admin_api import (
    AdminUserDetailView,
    AdminUserListView,
    AdminUserToggleActiveView,
)
from payments.admin_api import (
    AdminDashboardView,
    AdminOrderDetailView,
    AdminOrderListView,
)
from support.api import (
    AdminReplyView,
    AdminThreadDetailView,
    AdminThreadListView,
    MyMessageView,
    MyThreadView,
)
from reviews.api import ProductReviewListView, ProductReviewSubmitView


@api_view(['GET'])
def health(request):
    """A simple check that the backend is running and can reach the database."""
    try:
        connection.ensure_connection()
        db_ok = True
    except Exception:
        db_ok = False
    return Response({
        'status': 'ok',
        'service': 'velvault-backend',
        'database_connected': db_ok,
    })


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health, name='health'),
    path('api/auth/', include('accounts.urls')),
    path('api/admin/', include('catalog.urls')),
    # Public storefront API (no login)
    path('api/products/', PublicProductList.as_view(), name='public-products'),
    path('api/products/<slug:slug>/preview/', product_preview, name='public-product-preview'),
    path('api/products/<slug:slug>/', PublicProductDetail.as_view(), name='public-product-detail'),
    path('api/covers/<int:cover_id>/preview/', cover_preview, name='public-cover-preview'),
    # Product reviews (public read; purchasers can submit/edit/remove their own)
    path('api/products/<slug:slug>/reviews/', ProductReviewListView.as_view(), name='product-reviews'),
    path('api/products/<slug:slug>/reviews/mine/', ProductReviewSubmitView.as_view(), name='product-review-mine'),
    # Support chat (buyer's own thread + staff inbox)
    path('api/support/thread/', MyThreadView.as_view(), name='support-thread'),
    path('api/support/messages/', MyMessageView.as_view(), name='support-message'),
    path('api/admin/support/threads/', AdminThreadListView.as_view(), name='admin-support-threads'),
    path('api/admin/support/threads/<int:thread_id>/', AdminThreadDetailView.as_view(), name='admin-support-thread'),
    path('api/admin/support/threads/<int:thread_id>/reply/', AdminReplyView.as_view(), name='admin-support-reply'),
    # Admin dashboard
    path('api/admin/dashboard/', AdminDashboardView.as_view(), name='admin-dashboard'),
    # Admin order management
    path('api/admin/orders/', AdminOrderListView.as_view(), name='admin-orders'),
    path('api/admin/orders/<int:order_id>/', AdminOrderDetailView.as_view(), name='admin-order'),
    # Admin user management
    path('api/admin/users/', AdminUserListView.as_view(), name='admin-users'),
    path('api/admin/users/<int:user_id>/', AdminUserDetailView.as_view(), name='admin-user'),
    path('api/admin/users/<int:user_id>/toggle-active/', AdminUserToggleActiveView.as_view(), name='admin-user-toggle'),
    # Checkout / payments / library
    path('api/', include('payments.urls')),
    # Google / social sign-in flow (django-allauth)
    path('accounts/', include('allauth.urls')),
]
