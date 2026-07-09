"""Scan every file that is still 'pending' and update its status.

Useful when files were uploaded while the background worker wasn't running.
Run:  python manage.py rescan_pending
"""
from django.core.management.base import BaseCommand

from catalog.models import ProductFile
from catalog.scanning import CLEAN, scan_bytes


class Command(BaseCommand):
    help = "Scan all files still marked 'pending' and set them to clean/quarantined."

    def handle(self, *args, **options):
        pending = ProductFile.objects.filter(scan_status=ProductFile.SCAN_PENDING)
        self.stdout.write(f"Pending files to scan: {pending.count()}")
        for f in pending:
            try:
                data = f.blob.open("rb").read()
            except Exception as exc:
                self.stdout.write(f"  #{f.id} {f.filename}: cannot read bytes ({exc}) — skipped")
                continue
            try:
                status, signature = scan_bytes(data)
            except Exception as exc:
                self.stdout.write(
                    self.style.WARNING(
                        f"  #{f.id} {f.filename}: SCAN ERROR ({exc}) — left pending"
                    )
                )
                continue
            f.scan_status = (
                ProductFile.SCAN_CLEAN if status == CLEAN else ProductFile.SCAN_QUARANTINED
            )
            f.save(update_fields=["scan_status"])
            style = self.style.SUCCESS if f.scan_status == ProductFile.SCAN_CLEAN else self.style.ERROR
            self.stdout.write(style(f"  #{f.id} {f.filename}: {f.scan_status} {signature or ''}"))
        self.stdout.write("Done.")
