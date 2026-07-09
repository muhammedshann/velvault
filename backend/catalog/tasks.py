"""Background jobs for the catalog — currently the virus scan."""
import logging

from celery import shared_task

from .models import ProductFile
from .scanning import CLEAN, scan_bytes

logger = logging.getLogger(__name__)


@shared_task(name="catalog.scan_product_file")
def scan_product_file(file_id):
    """Scan one uploaded file and set its status to 'clean' or 'quarantined'.

    If the file or its bytes can't be read, or ClamAV can't be reached, the file
    is left 'pending' (so it is never sellable without a real clean scan).
    """
    try:
        product_file = ProductFile.objects.get(pk=file_id)
    except ProductFile.DoesNotExist:
        return "missing"

    try:
        data = product_file.blob.open("rb").read()
    except Exception:
        logger.warning("Could not read bytes for file %s; leaving pending.", file_id)
        return "unreadable"

    try:
        status, signature = scan_bytes(data)
    except Exception as exc:
        logger.warning("Virus scan failed for file %s (%s); leaving pending.", file_id, exc)
        return "scan-error"

    product_file.scan_status = (
        ProductFile.SCAN_CLEAN if status == CLEAN else ProductFile.SCAN_QUARANTINED
    )
    product_file.save(update_fields=["scan_status"])
    logger.info("File %s scan result: %s (%s)", file_id, product_file.scan_status, signature)
    return product_file.scan_status
