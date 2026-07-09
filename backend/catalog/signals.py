"""Catalog signals: queue a virus scan on upload, and clean up stored bytes
whenever a file/cover row is deleted (including CASCADE deletes from the ORM,
which bypass the API views' explicit cleanup)."""
from django.conf import settings
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import ProductCover, ProductFile
from .tasks import scan_product_file


@receiver(post_save, sender=ProductFile)
def trigger_scan_on_upload(sender, instance, created, **kwargs):
    if not getattr(settings, "SCAN_FILES_ON_UPLOAD", True):
        return
    if created and instance.scan_status == ProductFile.SCAN_PENDING:
        try:
            scan_product_file.delay(instance.id)
        except Exception:
            # Broker (Redis) unavailable — file stays 'pending' until scanned.
            pass


@receiver(post_delete, sender=ProductFile)
def delete_file_bytes(sender, instance, **kwargs):
    """When a ProductFile row goes away (any path), remove its stored bytes too."""
    try:
        if instance.blob:
            instance.blob.delete(save=False)
    except Exception:
        pass  # never let cleanup break the delete itself


@receiver(post_delete, sender=ProductCover)
def delete_cover_bytes(sender, instance, **kwargs):
    """Same for cover images — no orphaned blobs on cascade deletes."""
    try:
        if instance.image:
            instance.image.delete(save=False)
    except Exception:
        pass
