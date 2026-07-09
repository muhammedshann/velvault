"""Talks to the ClamAV virus scanner.

Kept separate so the scanner could be swapped later without touching the task.
"""
import io

from django.conf import settings

CLEAN = "clean"
QUARANTINED = "quarantined"


def scan_bytes(data):
    """Scan raw bytes with ClamAV.

    Returns (CLEAN, None) if safe, or (QUARANTINED, "<signature>") if a threat
    is found. Raises on connection/scan errors so the caller can leave the file
    'pending' (never auto-approving a file we couldn't actually scan).
    """
    import clamd

    scanner = clamd.ClamdNetworkSocket(
        host=settings.CLAMAV_HOST, port=settings.CLAMAV_PORT, timeout=120
    )
    result = scanner.instream(io.BytesIO(data))
    # result looks like {"stream": ("OK", None)} or {"stream": ("FOUND", "Eicar-...")}
    status, signature = result["stream"]
    if status == "OK":
        return (CLEAN, None)
    return (QUARANTINED, signature)
