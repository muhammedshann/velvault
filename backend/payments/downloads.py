"""Secure file delivery.

A file has NO existence outside these views — there is no public link. Every
request is checked in real time: the person must be logged in, OWN the product
(active entitlement), the file must be scan-clean, and they must be under the
daily rate limit. Then the bytes are streamed straight from storage.
"""
from datetime import timedelta

from django.conf import settings
from django.core import signing
from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import ProductFile

from .models import DownloadLog, Entitlement

DOWNLOAD_SALT = "keepsell.download"
TOKEN_MAX_AGE = 180  # seconds a download link stays valid


def _client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def _owns(user_id, product_file):
    return Entitlement.objects.filter(
        user_id=user_id, product=product_file.product, revoked_at__isnull=True
    ).exists()


class DownloadTokenView(APIView):
    """Issue a short-lived, single-file download link for a file the user owns."""

    permission_classes = [IsAuthenticated]

    def post(self, request, file_id):
        product_file = get_object_or_404(ProductFile, pk=file_id)
        if product_file.scan_status != ProductFile.SCAN_CLEAN:
            return Response({"detail": "This file isn't available for download yet."}, status=403)
        if not _owns(request.user.id, product_file):
            return Response({"detail": "You don't own this product."}, status=403)
        token = signing.dumps({"u": request.user.id, "f": file_id}, salt=DOWNLOAD_SALT)
        return Response({"download_url": f"/api/download/{file_id}/?token={token}"})


def download_file(request, file_id):
    """Stream a file to its owner. Gated by a signed token + live re-checks."""
    token = request.GET.get("token", "")
    try:
        payload = signing.loads(token, salt=DOWNLOAD_SALT, max_age=TOKEN_MAX_AGE)
    except signing.SignatureExpired:
        return HttpResponse("This download link has expired. Please try again.", status=403)
    except signing.BadSignature:
        return HttpResponse("Invalid download link.", status=403)

    if payload.get("f") != file_id:
        return HttpResponse("Invalid download link.", status=403)
    user_id = payload["u"]

    product_file = get_object_or_404(ProductFile, pk=file_id)

    # Re-check everything at delivery time (defence in depth).
    if product_file.scan_status != ProductFile.SCAN_CLEAN:
        return HttpResponse("This file isn't available for download.", status=403)
    if not _owns(user_id, product_file):
        return HttpResponse("You don't have access to this file.", status=403)

    # Daily rate limit per user + file.
    since = timezone.now() - timedelta(days=1)
    recent = DownloadLog.objects.filter(
        user_id=user_id, product_file=product_file, created_at__gte=since
    ).count()
    if recent >= settings.DOWNLOAD_DAILY_LIMIT:
        return HttpResponse(
            "Daily download limit reached for this file. Please try again tomorrow.", status=429
        )

    DownloadLog.objects.create(
        user_id=user_id, product_file=product_file, ip_address=_client_ip(request)
    )

    response = FileResponse(
        product_file.blob.open("rb"),
        as_attachment=True,
        filename=product_file.filename or f"file-{file_id}",
    )
    if product_file.mimetype:
        response["Content-Type"] = product_file.mimetype
    return response
