"""A pluggable storage backend that keeps file bytes in the database.

Everything reads/writes file bytes through this one class (Django's Storage API),
so moving to cloud storage (Cloudflare R2 / S3) later is a backend swap here, not
an application rewrite. See plan.md section 4.
"""
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible


@deconstructible
class DatabaseStorage(Storage):
    """Stores each file's bytes as a row in the StoredBlob table, keyed by name."""

    def _blob_model(self):
        # Imported lazily to avoid app-loading order problems.
        from .models import StoredBlob

        return StoredBlob

    def _open(self, name, mode="rb"):
        blob = self._blob_model().objects.get(key=name)
        return ContentFile(bytes(blob.data), name=name)

    def _save(self, name, content):
        content.seek(0)
        data = content.read()
        self._blob_model().objects.update_or_create(
            key=name, defaults={"data": data, "size": len(data)}
        )
        return name

    def exists(self, name):
        return self._blob_model().objects.filter(key=name).exists()

    def delete(self, name):
        self._blob_model().objects.filter(key=name).delete()

    def size(self, name):
        return self._blob_model().objects.get(key=name).size

    def url(self, name):
        # Files are never public: downloads go through an authenticated,
        # entitlement-checked view (built in a later phase). No direct URL.
        return None

    def get_available_name(self, name, max_length=None):
        # Keys are namespaced by us (seller/product/file); keep the given name.
        return name

    def generate_filename(self, filename):
        # Always use forward-slash keys (portable + correct for object storage),
        # instead of Django's default which turns them into backslashes on Windows.
        return str(filename).replace("\\", "/")
