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
from contextlib import closing
from datetime import date
from pathlib import Path

from ebbifold import workspaces
from ebbifold.review.daily_store import retest_plan
from ebbifold.review.store import default_store_path

from .materials import MaterialLibrary, route_data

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
    return json.loads(
        (root / "curriculum" / "catalog-202607.json").read_text(encoding="utf-8")
    )


def load_manifest(root: Path = REPO_ROOT) -> dict:
    return workspaces.load_manifest(root)


def course_availability(course: dict, textbooks: list) -> str:
    """Classify what a course actually offers locally.

    - "full": verified section content backed by a registered textbook
    - "structure": chapters/sections registered but content not yet verified
    - "metadata-only": registry entry without navigable content
    """
    chapters = course["chapters"]
    if not chapters:
        return "metadata-only"
    if _has_verified_section(chapters) and _textbooks(course["id"], textbooks):
        return "full"
    return "structure"


def _has_verified_section(chapters: list[dict]) -> bool:
    return any(
        section["contentCoverage"] == "verified"
        for chapter in chapters
        for section in chapter["sections"]
    )


def _textbooks(course_id: str, textbooks: list[dict]) -> list[dict]:
    return [
        {
            "id": tb["id"],
            "title": tb["title"],
            "edition": tb["edition"].get("designation"),
        }
        for tb in textbooks
        if course_id in tb["courseIds"]
    ]


def _section(section: dict, topics: list[dict]) -> dict:
    return {
        "id": section["id"],
        "title": section["title"],
        "coverage": section["contentCoverage"],
        "resources": section["resourceIds"],
        "topics": [topic for topic in topics if topic["section_id"] == section["id"]],
    }


def _chapters(course: dict, topics: list[dict]) -> list[dict]:
    return [
        {
            "id": chapter["id"],
            "title": chapter["title"],
            "sections": [_section(s, topics) for s in chapter["sections"]],
        }
        for chapter in course["chapters"]
    ]


def _course_entry(
    course: dict, textbooks: list[dict], topics: list[dict], guide: str | None
) -> dict:
    availability = course_availability(course, textbooks)
    if availability == "metadata-only" and any((topics, guide)):
        availability = "workspace"
    return {
        "id": course["id"],
        "code": course["code"],
        "title": course["title"],
        "credit_units": course["creditUnits"],
        "availability": availability,
        "chapters": _chapters(course, topics),
        "textbooks": _textbooks(course["id"], textbooks),
        "topics": topics,
        "guide": guide,
    }


def degree_tree(root: Path = REPO_ROOT) -> dict:
    """Return the catalog and its connections to actual course and implementation files."""
    root = root.resolve()
    catalog = load_catalog(root)
    topics = topic_index(root)
    curated = route_data(root).get("course_paths", {})
    names = {track["id"]: track["name"] for track in catalog["tracks"]}
    subjects = {}
    for course in catalog["courses"]:
        linked = [
            _topic_link(t)
            for t in topics.values()
            if course["code"] in t["course_codes"]
        ]
        guide = _course_guide(root, curated.get(course["code"]))
        entry = _course_entry(course, catalog["textbooks"], linked, guide)
        entry.update(
            subject_id=course["trackId"], subject_name=names[course["trackId"]]
        )
        subjects.setdefault(course["trackId"], []).append(entry)
    return {
        "subjects": [
            {
                "track": track,
                "name": names[track],
                "courses": sorted(rows, key=lambda c: c["id"]),
            }
            for track, rows in sorted(subjects.items())
        ],
        "course_count": len(catalog["courses"]),
        "credit_units": sum(c["creditUnits"] for c in catalog["courses"]),
    }


def _topic_link(topic: dict) -> dict:
    code, number = topic["course_code"], topic["section"]
    return {
        "id": topic["id"],
        "title": topic["title"],
        "path": topic["topic_path"],
        "section_id": f"section:{code.lower()}:{number}" if number else None,
    }


def _course_guide(root: Path, directory: str | None) -> str | None:
    if directory is None:
        return None
    candidate = (root / directory / "README.md").resolve()
    return (
        candidate.relative_to(root).as_posix()
        if candidate.is_relative_to(root) and candidate.is_file()
        else None
    )


def workspace_index(root: Path = REPO_ROOT) -> dict:
    """Programming workspaces, exercises, and applied projects from the manifest."""
    index = workspaces.ExerciseIndex(root)
    return {
        "workspaces": index.workspaces,
        "entries": list(index.by_id.values()),
    }


def study_route(root: Path = REPO_ROOT) -> dict:
    route = route_data(root)
    courses = {
        c["code"]: c
        for subject in degree_tree(root)["subjects"]
        for c in subject["courses"]
    }
    return {
        **route,
        "current": [courses[code] for code in route["current"] if code in courses],
        "selected": [courses[code] for code in route["selected"] if code in courses],
    }


def topic_index(root: Path = REPO_ROOT) -> dict[str, dict]:
    library = MaterialLibrary(root)
    topics = {}
    for entry in library.index.by_id.values():
        key = entry["topic_id"]
        base = library.index.by_id[key]
        guide = (base["topic_path"] or base["working_dir"]) + "/README.md"
        courses = {base["course_code"], *base["related_course_codes"]}
        if base["topic_path"]:
            courses.update(
                code
                for code, directory in library.course_paths.items()
                if base["topic_path"].startswith(directory.rstrip("/") + "/")
            )
        topic = topics.setdefault(
            key,
            {
                "course_codes": sorted(courses),
                "id": key,
                "title": base["title"],
                "course_code": base["course_code"],
                "section": base["section"],
                "guide": guide if library.file(guide) else None,
                "topic_path": base["topic_path"],
                "prerequisites": base["prerequisite_competency_ids"],
                "competencies": base["competency_ids"],
                "implementations": [],
            },
        )
        topic["implementations"].append(entry)
    for topic in topics.values():
        topic["implementations"].sort(
            key=lambda row: (not row["recommended"], row["language"])
        )
    return topics


def course_materials(root: Path, course_code: str) -> dict:
    library = MaterialLibrary(root)
    directory = library.course_paths.get(course_code)
    guide = f"{directory}/README.md" if directory else None
    return {
        "guide": guide if guide and library.file(guide) else None,
        "chapters": library.course_files(course_code),
        "topics": [
            topic
            for topic in topic_index(root).values()
            if course_code in topic["course_codes"]
        ],
    }


def _progress(conn: sqlite3.Connection, today: date) -> dict:
    tables = {
        row[0]
        for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
    }
    bank_results = []
    if "attempts" in tables:
        bank_results = [
            dict(row)
            for row in conn.execute(
                "SELECT item_id, concept_at_attempt, COUNT(*) AS count FROM attempts GROUP BY item_id, concept_at_attempt"
            )
        ]
    bank = sum(row["count"] for row in bank_results)
    plan = retest_plan(conn, today) if "study_retests" in tables else []
    skills = []
    if "study_responses" in tables:
        skills = _skill_counts(conn)
    total = bank + sum(row["count"] for row in skills)
    due = sum(slot["status"] in {"missed", "due", "assisted"} for slot in plan)
    return {
        "state": "active" if total else "no-records",
        "due_count": due,
        "total_attempts": total,
        "review_attempts": bank,
        "bank_results": bank_results,
        "skill_results": skills,
        "retests": plan,
        "message": "No review records yet.",
    }


def _skill_counts(conn: sqlite3.Connection) -> list[dict]:
    return [
        dict(row)
        for row in conn.execute(
            """SELECT i.competency_id, i.exercise_id, r.independent, r.correct, COUNT(*) AS count
           FROM study_items i JOIN study_responses r USING(item_id)
           GROUP BY i.competency_id, i.exercise_id, r.independent, r.correct"""
        )
    ]


def review_status(store_path: Path | None = None, *, today: date | None = None) -> dict:
    """Progress from actual learner records — never fabricated.

    Returns an explicit empty state when no review database exists yet.
    """
    path = Path(store_path or default_store_path())
    empty = {
        "due_count": 0,
        "total_attempts": 0,
        "review_attempts": 0,
        "bank_results": [],
        "skill_results": [],
        "retests": [],
    }
    if not path.exists():
        return {**empty, "state": "no-records", "message": "No review records yet."}
    try:
        with closing(
            sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)
        ) as db:
            db.row_factory = sqlite3.Row
            return _progress(db, today or date.today())
    except sqlite3.Error:
        return {
            **empty,
            "state": "unreadable",
            "message": "Review database present but unreadable.",
        }


def studio_index(root: Path = REPO_ROOT) -> dict:
    """Studio scenes and which renders exist locally (gitignored output)."""
    scenes_dir = root / "studio" / "ebbifold_studio" / "scenes"
    scenes = (
        sorted(p.stem for p in scenes_dir.glob("*.py") if p.stem != "__init__")
        if scenes_dir.is_dir()
        else []
    )
    manifests_dir = root / "studio" / "renders" / "manifests"
    renders = (
        sorted(p.name for p in manifests_dir.glob("*.json"))
        if manifests_dir.is_dir()
        else []
    )
    return {
        "scenes": scenes,
        "renders": renders,
        "setup_required": not (root / "studio" / ".venv").is_dir(),
    }
