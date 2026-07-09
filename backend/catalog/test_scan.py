"""Tests for the virus-scan background job (the ClamAV call itself is mocked)."""
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.test import TestCase, override_settings

from . import scanning
from .models import Product, ProductFile, Seller
from .tasks import scan_product_file

User = get_user_model()


class ScanTaskTests(TestCase):
    def setUp(self):
        user = User.objects.create_user(email="scan@example.com", password="x")
        self.seller = Seller.objects.create(user=user, display_name="Scan Seller")
        self.product = Product.objects.create(title="Scannable", seller=self.seller)

    def _make_file(self, content=b"some bytes", name="f.bin"):
        with override_settings(SCAN_FILES_ON_UPLOAD=False):
            f = ProductFile(product=self.product, seller=self.seller)
            f.blob = ContentFile(content, name=name)
            f.save()
        return f

    @patch("catalog.tasks.scan_bytes", return_value=(scanning.CLEAN, None))
    def test_clean_file_becomes_clean(self, mock_scan):
        f = self._make_file()
        scan_product_file(f.id)
        f.refresh_from_db()
        self.assertEqual(f.scan_status, ProductFile.SCAN_CLEAN)
        self.assertTrue(f.is_buyable)

    @patch("catalog.tasks.scan_bytes", return_value=(scanning.QUARANTINED, "Eicar-Test-Signature"))
    def test_infected_file_is_quarantined(self, mock_scan):
        f = self._make_file()
        scan_product_file(f.id)
        f.refresh_from_db()
        self.assertEqual(f.scan_status, ProductFile.SCAN_QUARANTINED)
        self.assertFalse(f.is_buyable)

    @patch("catalog.tasks.scan_bytes", side_effect=ConnectionError("clamav unreachable"))
    def test_scan_failure_leaves_pending(self, mock_scan):
        f = self._make_file()
        scan_product_file(f.id)
        f.refresh_from_db()
        # Safe default: never auto-approve a file we couldn't scan.
        self.assertEqual(f.scan_status, ProductFile.SCAN_PENDING)


class ScanSignalTests(TestCase):
    def setUp(self):
        user = User.objects.create_user(email="sig@example.com", password="x")
        self.seller = Seller.objects.create(user=user, display_name="Sig Seller")
        self.product = Product.objects.create(title="Triggers", seller=self.seller)

    @override_settings(SCAN_FILES_ON_UPLOAD=True)
    @patch("catalog.signals.scan_product_file")
    def test_upload_queues_a_scan(self, mock_task):
        f = ProductFile(product=self.product, seller=self.seller)
        f.blob = ContentFile(b"hello", name="a.txt")
        f.save()
        mock_task.delay.assert_called_once_with(f.id)
