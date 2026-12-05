"""Navigation data aggregation for the local learning dashboard.

Reads only committed, canonical sources: the curriculum registry catalog
(curriculum/catalog-202607.json) and the lab manifest (labs/manifest.json).
No guessing: when a course has only registry metadata, or a resource is not
available locally, the payload says so explicitly rather than fabricating
content. Progress comes from actual records (the review store database)
when present, and reports an explicit empty state otherwise.
"""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[4]

DASHBOARD_SECTIONS = (
    "Learn",
    "Practice",
    "Review",
    "Implement",
    "Experiment",
    "Mastery Check",
    "Educational Studio",
)


def load_catalog(root: Path = REPO_ROOT) -> dict:
    return json.loads((root / "curriculum" / "catalog-202607.json").read_text(encoding="utf-8"))


def load_manifest(root: Path = REPO_ROOT) -> dict:
    return json.loads((root / "labs" / "manifest.json").read_text(encoding="utf-8"))


def course_availability(course: dict, textbooks: list) -> str:
    """Classify what a course actually offers locally.

    - "full": verified section content backed by a registered textbook
    - "structure": chapters/sections registered but content not yet verified
    - "metadata-only": registry entry without navigable content
    """
    chapters = course.get("chapters") or []
    sections = [s for ch in chapters for s in (ch.get("sections") or [])]
    verified = [s for s in sections if s.get("contentCoverage") == "verified"]
    linked = [tb for tb in textbooks if course["id"] in (tb.get("courseIds") or [])]
    if verified and linked:
        return "full"
    if sections or chapters:
        return "structure"
    return "metadata-only"


def degree_tree(root: Path = REPO_ROOT) -> dict:
    """Subject -> course -> chapter -> section tree with availability flags."""
    catalog = load_catalog(root)
    subjects: dict[str, list] = {}
    for course in catalog["courses"]:
        track = course.get("trackId") or "ungrouped"
        entry = {
            "id": course["id"],
            "code": course.get("code"),
            "title": course.get("title"),
            "credit_units": course.get("creditUnits"),
            "availability": course_availability(course, catalog.get("textbooks") or []),
            "chapters": [
                {
                    "id": chapter.get("id"),
                    "title": chapter.get("title"),
                    "sections": [
                        {
                            "id": section.get("id"),
                            "title": section.get("title"),
                            "coverage": section.get("contentCoverage"),
                            "resources": section.get("resourceIds") or [],
                        }
                        for section in (chapter.get("sections") or [])
                    ],
                }
                for chapter in (course.get("chapters") or [])
            ],
            "textbooks": [
                {"id": tb.get("id"), "title": tb.get("title"), "edition": (tb.get("edition") or {}).get("designation")}
                for tb in (catalog.get("textbooks") or [])
                if course["id"] in (tb.get("courseIds") or [])
            ],
        }
        subjects.setdefault(track, []).append(entry)
    track_names = {tr["id"]: tr.get("name") or tr["id"] for tr in (catalog.get("tracks") or [])}
    return {
        "subjects": [
            {"track": track, "name": track_names.get(track, track), "courses": sorted(courses, key=lambda c: c["id"])}
            for track, courses in sorted(subjects.items())
        ],
        "course_count": len(catalog["courses"]),
        "credit_units": sum(c.get("creditUnits") or 0 for c in catalog["courses"]),
    }


def workspace_index(root: Path = REPO_ROOT) -> dict:
    """Programming workspaces, exercises, and applied projects from the manifest."""
    manifest = load_manifest(root)
    entries = []
    for exercise in manifest["exercises"]:
        item = {
            "id": exercise["id"],
            "title": exercise["title"],
            "workspace": exercise["workspace"].rstrip("/"),
            "status": exercise["status"],
            "test_command": exercise["test_command"],
            "starter": exercise["starter"],
            "kind": "project" if exercise["status"] == "project" else "exercise",
        }
        if "variant_of" in exercise:
            item["variant_of"] = exercise["variant_of"]
        entries.append(item)
    return {
        "workspaces": sorted(manifest["workspaces"]),
        "entries": entries,
    }


def review_status(store_path: Path | None = None) -> dict:
    """Progress from actual learner records — never fabricated.

    Returns an explicit empty state when no review database exists yet.
    """
    if store_path is None:
        from ebbifold.review.store import default_store_path

        store_path = Path(default_store_path())
    path = Path(store_path)
    if not path.exists():
        return {"state": "no-records", "message": "No review records yet — complete a review session to see progress here.", "due_count": 0, "total_attempts": 0}
    db = None
    try:
        db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        attempts = 0
        if "attempts" in tables:
            attempts = db.execute("SELECT COUNT(*) FROM attempts").fetchone()[0]
        return {"state": "active", "due_count": 0, "total_attempts": attempts}
    except sqlite3.Error:
        return {"state": "unreadable", "message": "Review database present but unreadable.", "due_count": 0, "total_attempts": 0}
    finally:
        if db is not None:
            db.close()


def studio_index(root: Path = REPO_ROOT) -> dict:
    """Studio scenes and which renders exist locally (gitignored output)."""
    scenes_dir = root / "studio" / "ebbifold_studio" / "scenes"
    scenes = sorted(p.stem for p in scenes_dir.glob("*.py") if p.stem != "__init__") if scenes_dir.is_dir() else []
    manifests_dir = root / "studio" / "renders" / "manifests"
    renders = sorted(p.name for p in manifests_dir.glob("*.json")) if manifests_dir.is_dir() else []
    return {
        "scenes": scenes,
        "renders": renders,
        "setup_required": not (root / "studio" / ".venv").is_dir(),
    }
