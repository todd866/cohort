"""Read existing private history without initializing or migrating its database."""

from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from ebbifold.workspaces import ExerciseIndex

from .check_catalog import BY_COMPETENCY


def _daily_history(conn: sqlite3.Connection, index: ExerciseIndex) -> list[dict]:
    result = []
    rows = conn.execute(
        """SELECT i.*, r.*, t.due_on
           FROM study_items i JOIN study_responses r USING(item_id)
           LEFT JOIN study_retests t ON t.competency_id=i.competency_id AND t.day=i.day"""
    )
    for row in rows:
        record = dict(row)
        # Records predating timestamps retain their date precision, including when
        # this read-only command opens a database before the writing app migrates it.
        record["answered_at"] = record.get("answered_at") or record["answered_on"]
        record["contributions"] = json.loads(record["contributions"])
        collection = BY_COMPETENCY.get(record["competency_id"])
        if collection:
            record.update(course=collection.course, source_lesson=collection.lesson)
        result.append({"record": record, "archived": False,
                       **index.location(record["exercise_id"] or record["item_id"], record["competency_id"])})
    return result


def _chronology(entry: dict) -> tuple:
    record = entry["record"]
    value = record["answered_at"]
    # Place records with an unknown time after the timed entries on the same
    # local date. Converting offsets orders known instants chronologically.
    if len(value) == 10:
        return value, 1, "", record["item_id"]
    instant = datetime.fromisoformat(value).astimezone(UTC)
    return instant.astimezone().date().isoformat(), 0, instant.isoformat(), record.get("attempt_id", record["item_id"])


def review_history(path: Path, index: ExerciseIndex) -> list[dict]:
    path = path.expanduser()
    if not path.exists():
        return []
    with closing(
        sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)
    ) as conn:
        conn.row_factory = sqlite3.Row
        tables = {
            row[0]
            for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
        }
        records = _daily_history(conn, index) if "study_responses" in tables else []
        for table, query in (
            ("attempts", "SELECT * FROM attempts"),
            ("archived_attempts", "SELECT * FROM archived_attempts"),
        ):
            if table in tables:
                for row in conn.execute(query):
                    record = dict(row)
                    records.append(
                        {
                            "record": record,
                            "archived": table == "archived_attempts",
                            **index.location(
                                record["item_id"], record.get("concept_at_attempt")
                            ),
                        }
                    )
    return sorted(records, key=_chronology)


def lab_history(path: Path, index: ExerciseIndex) -> dict:
    # This local CLI accepts an explicitly selected attempt anywhere on disk.
    # Open an existing regular JSON record, never a directory or device.
    selected = path.expanduser().resolve(strict=True)
    if selected.suffix.lower() != ".json" or not selected.is_file():
        raise ValueError("select a regular .json attempt file")
    with selected.open(encoding="utf-8-sig") as stream:
        record = json.load(stream)
    if not isinstance(record, dict) or not isinstance(record.get("exercise_id"), str):
        raise TypeError("local lab attempt needs a string exercise_id")
    location = index.location(record["exercise_id"])
    return {
        "record": record,
        "resolved": location["implementation"] is not None,
        **location,
    }
