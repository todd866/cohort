"""Read existing private history without initializing or migrating its database."""

from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from pathlib import Path

from ebbifold.workspaces import ExerciseIndex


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
        records = []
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
    return sorted(
        records,
        key=lambda entry: (
            entry["record"]["answered_at"],
            entry["record"]["attempt_id"],
        ),
    )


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
