"""Resolve stable exercise and topic IDs against the checked-out lab manifest."""

from __future__ import annotations

import json
from pathlib import Path, PurePosixPath, PureWindowsPath

from ebbifold.corpus.schema import find_repo_root


def load_manifest(root: Path | None = None) -> dict:
    root = root if root is not None else find_repo_root()
    return json.loads((root / "labs/manifest.json").read_text(encoding="utf-8"))


def _repo_path(value: str, base: str = "") -> str:
    path = PurePosixPath(value)
    windows = PureWindowsPath(value)
    invalid = (not value, bool(windows.anchor), ".." in path.parts, "\\" in value)
    if any(invalid):
        raise ValueError(f"expected a repository-relative manifest path, got {value!r}")
    return str(PurePosixPath(base) / path)


def _implementation(raw: dict) -> dict:
    path_base = raw.get("path_base", "labs")
    if path_base not in {"repo", "labs"}:
        raise ValueError(f"{raw['id']}: unknown path base {path_base!r}")
    base = "labs" if path_base == "labs" else ""
    language = raw.get("language") or raw["workspace"].rstrip("/")
    return {
        "id": raw["id"],
        "topic_id": raw.get("variant_of", raw["id"]),
        "topic_path": _repo_path(raw["topic_path"]) if raw.get("topic_path") else None,
        "course_code": raw["course_code"],
        "related_course_codes": raw.get("related_course_codes", []),
        "section": raw.get("section"),
        "title": raw["title"],
        "workspace": language,
        "language": language,
        "recommended": raw.get("recommended", False),
        "competency_ids": raw.get("competency_ids", []),
        "prerequisite_competency_ids": raw.get("prerequisite_competency_ids", []),
        "status": raw["status"],
        "kind": "project" if raw["status"] == "project" else "exercise",
        "starter": _repo_path(raw["starter"], base),
        "working_dir": _repo_path(raw.get("working_dir") or raw["workspace"], base),
        "test_command": raw["test_command"],
        **({"variant_of": raw["variant_of"]} if "variant_of" in raw else {}),
    }


class ExerciseIndex:
    """Join implementations by ID, independently of directory or manifest order."""

    def __init__(self, root: Path | None = None) -> None:
        self.root = root if root is not None else find_repo_root()
        manifest = load_manifest(self.root)
        self.workspaces = sorted(manifest["workspaces"])
        self.by_id: dict[str, dict] = {}
        for raw in manifest["exercises"]:
            entry = _implementation(raw)
            if entry["id"] in self.by_id:
                raise ValueError(f"duplicate exercise ID: {entry['id']}")
            self.by_id[entry["id"]] = entry
        unknown = {
            entry["topic_id"] for entry in self.by_id.values()
        } - self.by_id.keys()
        if unknown:
            raise ValueError(f"unknown topic IDs: {sorted(unknown)}")

    def location(self, item_id: str, competency_id: str | None = None) -> dict:
        """A competency-only review has no recorded implementation language."""
        entry = self.by_id.get(item_id)
        if entry:
            topics = [entry["topic_id"]]
        else:
            topics = sorted(
                {
                    record["topic_id"]
                    for record in self.by_id.values()
                    if competency_id in record["competency_ids"]
                }
            )
        return {
            "topics": [
                {"id": topic_id, "path": self.by_id[topic_id]["topic_path"]}
                for topic_id in topics
            ],
            "implementation": entry,
        }
