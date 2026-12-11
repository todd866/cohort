"""Local resource index — what educational material exists, where, and
under what rights.

The index is built locally and written to the gitignored .tmp/ directory;
it references local files by relative-within-library paths and never copies
restricted material into version control. Each entry carries provenance and
rights so the dashboard and exports can enforce the admission gates.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from .lessons import CONTENT_TYPES, RIGHTS_VALUES


def build_index(entries: list[dict]) -> dict:
    return {
        "version": 1,
        "built_at": datetime.now(timezone.utc).isoformat(),
        "entries": entries,
    }


def write_index(index: dict, path) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
    return path


def entry_for_file(relative_path: str, content_type: str, rights: str, provenance: dict, links: dict | None = None) -> dict:
    if content_type not in CONTENT_TYPES:
        raise ValueError(f"unknown content type: {content_type}")
    if rights not in RIGHTS_VALUES:
        raise ValueError(f"undeclared or invalid rights: {rights}")
    if not isinstance(provenance, dict) or not provenance.get("source"):
        raise ValueError("provenance.source is required")
    return {
        "path": relative_path,
        "type": content_type,
        "rights": rights,
        "provenance": provenance,
        "links": links or {},
    }
