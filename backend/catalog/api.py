"""API for the catalog: staff-only admin (/api/admin/...) + public storefront (/api/products/...)."""
import io

from django.conf import settings
from django.db.models import Avg, Count, Exists, OuterRef
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, status, viewsets
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Product, ProductCover, ProductFile
from .serializers import ProductFileSerializer, ProductSerializer, PublicProductSerializer
from .validation import validate_upload


class ProductViewSet(viewsets.ModelViewSet):
    """List / create / update / delete products (staff only)."""

    queryset = Product.objects.all().prefetch_related("files")
    serializer_class = ProductSerializer
    permission_classes = [IsAdminUser]

    def perform_destroy(self, instance):
        # Clean up the stored bytes of the product's files + covers before the
        # rows cascade away, so deleting a product doesn't leave orphaned blobs.
        for f in instance.files.all():
            try:
                if f.blob:
                    f.blob.delete(save=False)
            except Exception:
                pass
        for c in instance.covers.all():
            try:
                if c.image:
                    c.image.delete(save=False)
            except Exception:
                pass
        instance.delete()


def _scan_file_now(product_file):
    """Scan a file synchronously and store the result. Returns True if the scan
    ran (clean/quarantined), False if ClamAV couldn't be reached (left pending)."""
    from .scanning import CLEAN, scan_bytes

    try:
        data = product_file.blob.open("rb").read()
        result, _signature = scan_bytes(data)
    except Exception:
        return False
    product_file.scan_status = (
        ProductFile.SCAN_CLEAN if result == CLEAN else ProductFile.SCAN_QUARANTINED
    )
    product_file.save(update_fields=["scan_status"])
    return True


class ProductFileUploadView(APIView):
    """Upload a file onto a product."""

    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, product_id):
        product = get_object_or_404(Product, pk=product_id)
        upload = request.FILES.get("file")
        if not upload:
            return Response({"detail": "No file provided."}, status=status.HTTP_400_BAD_REQUEST)
        # Enforce the product's type: e.g. an "image" product only accepts images.
        ok, message = validate_upload(product.product_type, upload.name, upload.content_type)
        if not ok:
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)
        product_file = ProductFile(product=product)
        product_file.blob = upload
        product_file.save()  # captures name/type/size/checksum, sets scan_status=pending

        # Scan the file RIGHT NOW (synchronously) so its status is real by the
        # time this response returns. The upload signal also queues an async
        # scan for production, but a background worker isn't guaranteed to be
        # running — doing it here means the scan actually happens on upload
        # instead of sitting 'pending' forever. If ClamAV can't be reached, the
        # file is left 'pending' (never auto-approved) and "Rescan" can retry.
        if getattr(settings, "SCAN_FILES_ON_UPLOAD", True):
            _scan_file_now(product_file)
        return Response(ProductFileSerializer(product_file).data, status=status.HTTP_201_CREATED)


class ProductFileDeleteView(APIView):
    """Delete a single file (and its stored bytes)."""

    permission_classes = [IsAdminUser]

    def delete(self, request, file_id):
        product_file = get_object_or_404(ProductFile, pk=file_id)
        try:
            if product_file.blob:
                product_file.blob.delete(save=False)
        except Exception:
            pass
        product_file.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductFileRescanView(APIView):
    """Staff: scan a file right now and return its updated status."""

    permission_classes = [IsAdminUser]

    def post(self, request, file_id):
        product_file = get_object_or_404(ProductFile, pk=file_id)
        if not _scan_file_now(product_file):
            return Response(
                {"detail": "The scan couldn't run — is the virus scanner (ClamAV) running?"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(ProductFileSerializer(product_file).data)


def _public_products():
    """Published products that are fully scanned & safe: have >=1 file and NO
    file still pending or quarantined (i.e. every file is clean)."""
    has_file = ProductFile.objects.filter(product=OuterRef("pk"))
    unclean = ProductFile.objects.filter(product=OuterRef("pk")).exclude(
        scan_status=ProductFile.SCAN_CLEAN
    )
    return (
        Product.objects.filter(status=Product.STATUS_PUBLISHED)
        .annotate(_has_file=Exists(has_file), _has_unclean=Exists(unclean))
        .filter(_has_file=True, _has_unclean=False)
        .annotate(average_rating=Avg("reviews__rating"), review_count=Count("reviews", distinct=True))
        .select_related("seller")
        .prefetch_related("files", "covers")
    )


class PublicProductList(generics.ListAPIView):
    """Public: list published products whose files have all passed the virus scan."""

    permission_classes = [AllowAny]
    serializer_class = PublicProductSerializer

    def get_queryset(self):
        return _public_products().order_by("-created_at")


class PublicProductDetail(generics.RetrieveAPIView):
    """Public: one published, fully-scanned product by its slug."""

    permission_classes = [AllowAny]
    serializer_class = PublicProductSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return _public_products()


def _downsized_jpeg(data, max_px=1000):
    """Return a downsized JPEG copy of image bytes (preview, not the original)."""
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = 50_000_000  # guard against decompression bombs
    img = Image.open(io.BytesIO(data)).convert("RGB")
    img.thumbnail((max_px, max_px))
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=82)
    return out.getvalue()


def _serve_cover_jpeg(request, image_field):
    """Stream a downsized JPEG of an image field. ?size=full serves a bigger copy."""
    max_px = 1600 if request.GET.get("size") == "full" else 1000
    try:
        data = image_field.open("rb").read()
        jpeg = _downsized_jpeg(data, max_px=max_px)
    except Exception:
        raise Http404("Preview unavailable.")
    response = HttpResponse(jpeg, content_type="image/jpeg")
    response["Cache-Control"] = "public, max-age=120"
    return response


def product_preview(request, slug):
    """Public: a DOWNSIZED JPEG of the product's PRIMARY cover image.

    Downloadable files are never served here — only the seller's cover image(s),
    at reduced size. Products with no cover have no inline preview.
    """
    product = get_object_or_404(Product, slug=slug)
    cover = product.primary_cover
    image_field = cover.image if cover else product.cover_image
    if not image_field:
        raise Http404("No cover image for this product.")
    return _serve_cover_jpeg(request, image_field)


def cover_preview(request, cover_id):
    """Public: a DOWNSIZED JPEG of one specific cover image in a product's gallery."""
    cover = get_object_or_404(ProductCover, pk=cover_id)
    return _serve_cover_jpeg(request, cover.image)


class ProductCoversView(APIView):
    """Staff: add one or more cover images to a product's gallery, or list them."""

    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def _is_image(self, upload):
        try:
            from PIL import Image

            Image.open(upload).verify()
            upload.seek(0)
            return True
        except Exception:
            return False

    def _covers(self, product):
        return [
            {"id": c.id, "sort_order": c.sort_order} for c in product.covers.all()
        ]

    def get(self, request, product_id):
        product = get_object_or_404(Product, pk=product_id)
        return Response({"covers": self._covers(product)})

    def post(self, request, product_id):
        product = get_object_or_404(Product, pk=product_id)
        uploads = request.FILES.getlist("covers") or request.FILES.getlist("cover")
        if not uploads:
            return Response({"detail": "No image provided."}, status=status.HTTP_400_BAD_REQUEST)
        next_order = (
            product.covers.order_by("-sort_order").values_list("sort_order", flat=True).first()
        )
        next_order = (next_order + 1) if next_order is not None else 0
        created = 0
        for upload in uploads:
            if not self._is_image(upload):
                return Response(
                    {"detail": f"“{upload.name}” isn't a valid image."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            ProductCover.objects.create(product=product, image=upload, sort_order=next_order)
            next_order += 1
            created += 1
        return Response(
            {"detail": f"Added {created} image(s).", "covers": self._covers(product)},
            status=status.HTTP_201_CREATED,
        )


class ProductCoverDeleteView(APIView):
    """Staff: remove one cover image from a product's gallery."""

    permission_classes = [IsAdminUser]

    def delete(self, request, cover_id):
        cover = get_object_or_404(ProductCover, pk=cover_id)
        try:
            cover.image.delete(save=False)
        except Exception:
            pass
        cover.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductCoverPrimaryView(APIView):
    """Staff: make a cover the primary one (moved to the front of the gallery)."""

    permission_classes = [IsAdminUser]

    def post(self, request, cover_id):
        cover = get_object_or_404(ProductCover, pk=cover_id)
        # Renumber so this cover is first, keeping the others' relative order.
        others = cover.product.covers.exclude(pk=cover.pk)
        cover.sort_order = 0
        cover.save(update_fields=["sort_order"])
        for i, other in enumerate(others, start=1):
            if other.sort_order != i:
                other.sort_order = i
                other.save(update_fields=["sort_order"])
        return Response({"detail": "Primary cover updated."})


class AdminStatsView(APIView):
    """Quick numbers for the dashboard."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        return Response(
            {
                "products": Product.objects.count(),
                "published": Product.objects.filter(status=Product.STATUS_PUBLISHED).count(),
                "drafts": Product.objects.filter(status=Product.STATUS_DRAFT).count(),
                "files": ProductFile.objects.count(),
                "pending_scans": ProductFile.objects.filter(
                    scan_status=ProductFile.SCAN_PENDING
                ).count(),
                "quarantined": ProductFile.objects.filter(
                    scan_status=ProductFile.SCAN_QUARANTINED
                ).count(),
            }
        )
