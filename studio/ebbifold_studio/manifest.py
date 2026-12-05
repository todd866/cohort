"""Render manifests: every produced artifact records what made it.

A manifest is JSON written next to the output in renders/ — scene module and
class, quality flag, input trace files, output path, timestamps, and the manim
version. Exports (PR 7) refuse artifacts without a valid manifest.
"""
import json
from datetime import datetime, timezone
from pathlib import Path

MANIFEST_SUFFIX = ".manifest.json"
REQUIRED_KEYS = {
    "scene_module",
    "scene_class",
    "quality",
    "inputs",
    "output",
    "started_at",
    "finished_at",
    "manim_version",
}


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def new_manifest(scene_module, scene_class, quality, inputs, output, started_at=None):
    return {
        "scene_module": scene_module,
        "scene_class": scene_class,
        "quality": quality,
        "inputs": [str(p) for p in inputs],
        "output": str(output),
        "started_at": started_at or utc_now(),
        "finished_at": None,
        "manim_version": None,
    }


def finalize(manifest, manim_version):
    manifest["finished_at"] = utc_now()
    manifest["manim_version"] = str(manim_version)
    return manifest


def write_manifest(manifest, directory):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    digits = "".join(c for c in manifest["started_at"] if c.isdigit())
    stamp = digits[:14]  # YYYYMMDDHHMMSS — collisions need same-second reruns
    name = f"{manifest['scene_class']}-{manifest['quality']}-{stamp}{MANIFEST_SUFFIX}"
    path = directory / name
    path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return path


def validate_manifest(path):
    """Raise ValueError unless the manifest is complete and well-formed."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("manifest must be a JSON object")
    missing = REQUIRED_KEYS - set(data)
    if missing:
        raise ValueError(f"manifest missing keys: {sorted(missing)}")
    if not isinstance(data["inputs"], list):
        raise ValueError("inputs must be a list")
    if data["finished_at"] is None:
        raise ValueError("manifest was never finalized")
    if not data["manim_version"]:
        raise ValueError("manifest does not record the manim version")
    return data
