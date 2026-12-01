"""Offline map asset integrity verification & zero-external-URL enforcement (C3)."""

from __future__ import annotations

import hashlib
import re
from pathlib import Path

EXTERNAL_URL_PATTERN = re.compile(r"https?://(?!(?:localhost|127\.0\.0\.1)\b)", re.IGNORECASE)


def compute_asset_hashes(static_dir: Path) -> dict[str, str]:
    """Compute SHA-256 digests for all vendored/self-hosted static JS/CSS assets."""
    hashes: dict[str, str] = {}
    for p in sorted(static_dir.rglob("*")):
        if p.is_file():
            rel = p.relative_to(static_dir).as_posix()
            hashes[rel] = hashlib.sha256(p.read_bytes()).hexdigest()
    return hashes


def verify_no_external_urls(text: str, source_name: str) -> None:
    """Fail-closed check ensuring zero external map/CDN URLs exist in templates or assets."""
    # Allow explicit ODbL attribution text/link only if non-fetching, or block all external src/href/fetch
    for match in re.finditer(r'(?:src|href|url|fetch)\s*[:=(]\s*["\']?(https?://[^"\'\s)>]+)', text, re.IGNORECASE):
        url = match.group(1)
        if not url.startswith(("http://localhost", "http://127.0.0.1")):
            raise ValueError(f"C3 offline violation in {source_name}: external URL '{url}' found.")
