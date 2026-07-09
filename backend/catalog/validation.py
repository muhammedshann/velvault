"""Rules for which uploaded file types are allowed for each product type.

A product marked "Image" should only accept image files, "Video" only videos,
and so on. Bundle-style types (zip, template, source code, design asset) accept
any file. Validation checks the file extension AND the browser-reported type so
a renamed file is still caught.
"""
import os

# product_type -> {label, exts, mime_prefixes}
TYPE_RULES = {
    "image": {
        "label": "an image",
        "exts": (".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tif", ".tiff", ".svg", ".heic"),
        "mimes": ("image/",),
    },
    "video": {
        "label": "a video",
        "exts": (".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v", ".mpg", ".mpeg"),
        "mimes": ("video/",),
    },
    "audio": {
        "label": "an audio file",
        "exts": (".mp3", ".wav", ".flac", ".aac", ".ogg", ".m4a", ".aiff", ".wma"),
        "mimes": ("audio/",),
    },
    "pdf": {
        "label": "a PDF",
        "exts": (".pdf",),
        "mimes": ("application/pdf",),
    },
    "ebook": {
        "label": "an ebook (EPUB, MOBI or PDF)",
        "exts": (".epub", ".mobi", ".azw3", ".pdf"),
        "mimes": ("application/pdf", "application/epub", "application/x-mobipocket-ebook"),
    },
}

# These product types are file bundles and accept any file.
UNRESTRICTED = {"zip", "template", "source_code", "design_asset"}


def accept_attr_for(product_type):
    """The HTML file-input `accept` string for a product type (UX hint only)."""
    rule = TYPE_RULES.get(product_type)
    if not rule:
        return ""  # no restriction
    return ",".join(rule["exts"]) + "," + ",".join(m + "*" if m.endswith("/") else m for m in rule["mimes"])


def validate_upload(product_type, filename, content_type=""):
    """Return (ok: bool, message: str). ok=True means the upload is allowed."""
    if product_type in UNRESTRICTED or product_type not in TYPE_RULES:
        return True, ""
    rule = TYPE_RULES[product_type]
    ext = os.path.splitext(filename or "")[1].lower()
    ctype = (content_type or "").lower()
    ext_ok = ext in rule["exts"]
    mime_ok = any(ctype.startswith(m) for m in rule["mimes"])
    if ext_ok or mime_ok:
        return True, ""
    return (
        False,
        f"This product is set to “{product_type}”, so only {rule['label']} can be uploaded here "
        f"(you tried to upload “{filename}”). Change the product type, or upload a matching file.",
    )
