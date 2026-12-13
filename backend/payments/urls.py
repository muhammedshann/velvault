"""Checkout / library / downloads / webhook routes (mounted under /api/)."""
from django.urls import path

from . import api, downloads

urlpatterns = [
    path("orders/<int:order_id>/files/<int:file_id>/", downloads.order_file, name="order-file"),
    path("payments/config/", api.PaymentsConfigView.as_view(), name="payments-config"),
    path("checkout/", api.CheckoutView.as_view(), name="checkout"),
    path("checkout/<int:order_id>/confirm/", api.ConfirmView.as_view(), name="checkout-confirm"),
    path("library/", api.LibraryView.as_view(), name="library"),
    path("library/<int:entitlement_id>/", api.RemoveFromLibraryView.as_view(), name="library-remove"),
    path("my/owned/", api.MyOwnedView.as_view(), name="my-owned"),
    path("download/<int:file_id>/token/", downloads.DownloadTokenView.as_view(), name="download-token"),
    path("download/<int:file_id>/", downloads.download_file, name="download-file"),
    path("webhooks/razorpay/", api.razorpay_webhook, name="razorpay-webhook"),
    path("webhooks/paypal/", api.paypal_webhook, name="paypal-webhook"),
]
