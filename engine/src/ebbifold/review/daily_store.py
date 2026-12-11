"""Private paper, warm-up and independent-check evidence beside the review scheduler."""

from __future__ import annotations

import json
import secrets
import sqlite3
from collections.abc import Callable, Iterator
from contextlib import closing, contextmanager
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path

from ebbifold.workspaces import ExerciseIndex

from .check_catalog import BY_COMPETENCY, CheckCollection, course_checks
from .daily_items import warmups
from .store import _validate_store_path, default_store_path
from .study_evidence import PaperEntry, Submission, export_new_file, required_text

RETEST_DAYS = (1, 7, 30)

_SCHEMA = """
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS study_items (
    item_id TEXT PRIMARY KEY, competency_id TEXT NOT NULL, opened_on TEXT NOT NULL,
    exercise_id TEXT, day INTEGER CHECK(day IN (1,7,30)), retry_of TEXT REFERENCES study_items
);
CREATE TABLE IF NOT EXISTS study_responses (
    item_id TEXT PRIMARY KEY REFERENCES study_items, answered_on TEXT NOT NULL,
    answer TEXT NOT NULL, explanation TEXT NOT NULL, help TEXT NOT NULL,
    contributions TEXT NOT NULL, independent INTEGER NOT NULL, correct INTEGER NOT NULL,
    answered_at TEXT
);
CREATE TABLE IF NOT EXISTS study_retests (
    competency_id TEXT NOT NULL, day INTEGER NOT NULL CHECK(day IN (1,7,30)),
    baseline TEXT NOT NULL REFERENCES study_responses, due_on TEXT NOT NULL,
    PRIMARY KEY(competency_id, day)
);
CREATE TABLE IF NOT EXISTS study_paper (
    paper_id INTEGER PRIMARY KEY, topic_id TEXT NOT NULL, recorded_on TEXT NOT NULL,
    original_id INTEGER REFERENCES study_paper, error_note TEXT, notebook TEXT,
    filename TEXT, contents BLOB,
    CHECK((original_id IS NULL) = (error_note IS NULL)),
    CHECK(notebook IS NOT NULL OR contents IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS study_warmups (
    study_date TEXT PRIMARY KEY, responses TEXT NOT NULL, help TEXT NOT NULL
);
"""


def _local_now() -> datetime:
    return datetime.now().astimezone()


def _calendar_day(moment: date) -> date:
    return moment.date() if isinstance(moment, datetime) else moment


@dataclass(frozen=True)
class CheckRequest:
    collection: CheckCollection
    day: int | None
    retry_of: str | None
    exercise_id: str | None


def _responses(conn: sqlite3.Connection, competency: str, day: int) -> list[dict]:
    records = conn.execute(
        """SELECT i.item_id, i.exercise_id, i.retry_of, r.answered_on, r.help, r.independent, r.correct
           FROM study_items i JOIN study_responses r USING(item_id)
           WHERE i.competency_id=? AND i.day=? ORDER BY r.answered_on, r.rowid""",
        (competency, day),
    )
    return [dict(row) for row in records]


def _status(attempts: list[dict], due: date, today: date) -> str:
    if any(row["independent"] for row in attempts):
        return "independently-completed"
    if attempts:
        return "assisted"
    if today > due:
        return "missed"
    return "due" if today == due else "pending"


def retest_plan(conn: sqlite3.Connection, today: date, competency: str | None = None) -> list[dict]:
    result = []
    for slot in conn.execute(
        """SELECT * FROM study_retests WHERE ? IS NULL OR competency_id=?
           ORDER BY due_on, competency_id, day""", (competency, competency)
    ):
        due = date.fromisoformat(slot["due_on"])
        attempts = _responses(conn, slot["competency_id"], slot["day"])
        status = _status(attempts, due, today)
        for record in attempts:
            record["timing"] = (
                "late" if record["answered_on"] > slot["due_on"] else "on-time"
            )
        result.append(
            {
                **dict(slot),
                "status": status,
                "overdue_for_independent_check": today > due
                and status != "independently-completed",
                "attempts": attempts,
            }
        )
    return result


def _retry(conn: sqlite3.Connection, parent: str, day: int | None) -> dict:
    previous = conn.execute(
        "SELECT i.* FROM study_items i JOIN study_responses USING(item_id) WHERE item_id=?",
        (parent,),
    ).fetchone()
    if not previous:
        raise ValueError("An assisted retry needs a previously submitted check.")
    if day is not None and day != previous["day"]:
        raise ValueError("The retry belongs to the original check's review day.")
    return dict(previous)


def _reserve(
    conn: sqlite3.Connection,
    today: date,
    request: CheckRequest,
) -> dict:
    existing = conn.execute(
        """SELECT i.item_id, i.exercise_id FROM study_items i LEFT JOIN study_responses r USING(item_id)
           WHERE i.competency_id=? AND i.day IS ? AND i.retry_of IS ? AND r.item_id IS NULL""",
        (request.collection.competency, request.day, request.retry_of),
    ).fetchone()
    if existing:
        if request.exercise_id is not None and request.exercise_id != existing["exercise_id"]:
            raise ValueError(
                "An open check already has a recorded implementation. Resume without --exercise."
            )
        return {**dict(existing), "resumed": True}
    used = {row[0] for row in conn.execute(
        "SELECT item_id FROM study_items WHERE competency_id=?", (request.collection.competency,)
    )}
    fresh = sorted(request.collection.items.keys() - used)
    if not fresh:
        raise ValueError(
            "All variations have been issued. A new item collection is needed."
        )
    item_id = secrets.choice(fresh)
    conn.execute(
        "INSERT INTO study_items VALUES(?,?,?,?,?,?)",
        (item_id, request.collection.competency, today.isoformat(), request.exercise_id, request.day, request.retry_of),
    )
    return {"item_id": item_id, "exercise_id": request.exercise_id, "resumed": False}


def _open_response(
    conn: sqlite3.Connection, item_id: str, today: date, independent: bool
) -> dict:
    item = conn.execute(
        """SELECT i.* FROM study_items i LEFT JOIN study_responses r USING(item_id)
           WHERE i.item_id=? AND r.item_id IS NULL""",
        (item_id,),
    ).fetchone()
    if item is None:
        raise ValueError("Choose an open check. Submitted responses are permanent.")
    if today.isoformat() < item["opened_on"]:
        raise ValueError("An answer cannot predate its prompt.")
    if item["retry_of"] is not None and independent:
        raise ValueError("Describe the help received for this assisted retry.")
    return dict(item)


def _schedule(conn: sqlite3.Connection, competency: str, item_id: str, today: date) -> None:
    slots = [
        (competency, day, item_id, (today + timedelta(days=day)).isoformat())
        for day in RETEST_DAYS
    ]
    conn.executemany("INSERT OR IGNORE INTO study_retests VALUES(?,?,?,?)", slots)


def _retry_request(previous: dict, course: str | None, exercise: str | None) -> CheckRequest:
    collection = BY_COMPETENCY[previous["competency_id"]]
    if course is not None and collection.course != course:
        raise ValueError("A retry belongs to the course and competency of its original check.")
    return CheckRequest(collection, previous["day"], previous["item_id"], exercise or previous["exercise_id"])


def _validate_implementation(exercise: str, collection: CheckCollection) -> None:
    entry = ExerciseIndex().by_id.get(exercise)
    if entry is None or collection.competency not in entry["competency_ids"]:
        raise ValueError("Choose a registered implementation of this competency or omit --exercise.")


class DailyStudy:
    def __init__(
        self, path: Path | None = None, clock: Callable[[], date] = _local_now
    ):
        self.path = _validate_store_path(default_store_path() if path is None else path)
        self._now = clock
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connection() as conn:
            conn.executescript(_SCHEMA)
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(study_responses)")}
            if "answered_at" not in columns:
                conn.execute("ALTER TABLE study_responses ADD COLUMN answered_at TEXT")

    def clock(self) -> date:
        return _calendar_day(self._now())

    @contextmanager
    def connection(self, *, write: bool = False) -> Iterator[sqlite3.Connection]:
        with closing(sqlite3.connect(self.path, isolation_level=None)) as conn:
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys=ON")
            if write:
                conn.execute("BEGIN IMMEDIATE")
            with conn:
                yield conn

    def plan(self, course: str | None = None) -> list[dict]:
        competency = course_checks(course).competency if course is not None else None
        with self.connection() as conn:
            return retest_plan(conn, self.clock(), competency)

    def start(
        self,
        *,
        day: int | None = None,
        retry_of: str | None = None,
        exercise_id: str | None = None,
        course: str | None = None,
    ) -> dict:
        today = self.clock()
        with self.connection(write=True) as conn:
            if retry_of is not None:
                request = _retry_request(_retry(conn, retry_of, day), course, exercise_id)
            else:
                collection = course_checks(course or "E078")
                day = self._select_day(conn, today, collection.competency, day)
                request = CheckRequest(collection, day, None, exercise_id)
            if exercise_id is not None:
                _validate_implementation(exercise_id, request.collection)
            item = _reserve(conn, today, request)
        return {
            **item,
            "competency_id": request.collection.competency,
            "day": request.day,
            "retry_of": retry_of,
            "prompt": request.collection.items[item["item_id"]].prompt,
        }

    @staticmethod
    def _select_day(
        conn: sqlite3.Connection, today: date, competency: str, day: int | None
    ) -> int | None:
        slots = retest_plan(conn, today, competency)
        if not slots and day is None:
            return None
        candidates = slots if day is None else [slot for slot in slots if slot["day"] == day]
        for slot in candidates:
            if slot["status"] in {"due", "missed", "assisted"}:
                return slot["day"]
        raise ValueError(
            "No independent retest is due for that selection. Use the plan to see the dates."
        )

    def submit(self, item_id: str, **details) -> dict:
        response = Submission(**details)
        answer = required_text(response.answer, "an answer")
        explanation = required_text(response.explanation, "your explanation")
        help_used = required_text(response.help_used, "the actual help received, or 'none'")
        roles = response.owners()
        moment = self._now()
        today = _calendar_day(moment)
        independent = response.independent
        with self.connection(write=True) as conn:
            item = _open_response(conn, item_id, today, independent)
            feedback = BY_COMPETENCY[item["competency_id"]].items[item_id].feedback(answer)
            conn.execute(
                """INSERT INTO study_responses(item_id, answered_on, answer, explanation, help,
                        contributions, independent, correct, answered_at) VALUES(?,?,?,?,?,?,?,?,?)""",
                (
                    item_id,
                    today.isoformat(),
                    answer,
                    explanation,
                    help_used,
                    json.dumps(roles),
                    independent,
                    feedback["correct"],
                    moment.isoformat() if isinstance(moment, datetime) else None,
                ),
            )
            if item["day"] is None and independent:
                _schedule(conn, item["competency_id"], item_id, today)
        # Only the committed response may unlock feedback.
        return {"item_id": item_id, "independent": independent, **feedback}

    def feedback(self, item_id: str, *, worked: bool = False) -> dict:
        with self.connection() as conn:
            row = conn.execute(
                """SELECT i.competency_id, r.answer FROM study_items i JOIN study_responses r
                   USING(item_id) WHERE item_id=?""", (item_id,)
            ).fetchone()
        if row is None:
            raise ValueError("Submit your answer and explanation first.")
        return BY_COMPETENCY[row["competency_id"]].items[item_id].feedback(row["answer"], worked=worked)

    def save_paper(self, topic_id: str, **details) -> int:
        entry = PaperEntry(**details)
        notebook = entry.locator()
        error_note = entry.correction()
        filename, contents = entry.attachment()
        today = self.clock().isoformat()
        with self.connection(write=True) as conn:
            if entry.original_id is not None:
                parent = conn.execute(
                    """SELECT 1 FROM study_paper WHERE paper_id=? AND original_id IS NULL
                       AND topic_id=? AND recorded_on<=?""", (entry.original_id, topic_id, today),
                ).fetchone()
                if parent is None:
                    raise ValueError("Choose an earlier original for this topic.")
            row = conn.execute(
                """INSERT INTO study_paper(topic_id,recorded_on,original_id,error_note,notebook,filename,contents)
                   VALUES(?,?,?,?,?,?,?)""",
                (
                    topic_id,
                    today,
                    entry.original_id,
                    error_note,
                    notebook,
                    filename,
                    contents,
                ),
            )
            return row.lastrowid

    def papers(self, topic_id: str) -> list[dict]:
        with self.connection() as conn:
            rows = conn.execute(
                """SELECT paper_id, topic_id, recorded_on, original_id, error_note, notebook, filename
                   FROM study_paper WHERE topic_id=? ORDER BY recorded_on,paper_id""",
                (topic_id,),
            )
            return [dict(row) for row in rows]

    def export_paper(self, paper_id: int, destination: Path) -> None:
        with self.connection() as conn:
            row = conn.execute(
                "SELECT contents FROM study_paper WHERE paper_id=?", (paper_id,)
            ).fetchone()
        if not row or row["contents"] is None:
            raise ValueError("This entry has no file attachment.")
        export_new_file(destination, row["contents"])

    def save_warmup(
        self, day: date, responses: list[tuple[str, str]], help_used: str
    ) -> None:
        help_used = required_text(help_used, "the actual help received, or 'none'")
        items = warmups(day)
        if len(responses) != len(items):
            raise ValueError("Complete all three warm-up prompts.")
        for item, (answer, reason) in zip(items, responses, strict=True):
            required_text(reason, "your prediction or reasoning")
            item.check(required_text(answer, "your answer"))
        with self.connection(write=True) as conn:
            if conn.execute(
                "SELECT 1 FROM study_warmups WHERE study_date=?", (day.isoformat(),)
            ).fetchone():
                raise ValueError("Today's warm-up has already been submitted.")
            conn.execute(
                "INSERT INTO study_warmups VALUES(?,?,?)",
                (day.isoformat(), json.dumps(responses), help_used),
            )

    def warmup_feedback(self, day: date) -> list[dict]:
        with self.connection() as conn:
            row = conn.execute(
                "SELECT responses FROM study_warmups WHERE study_date=?",
                (day.isoformat(),),
            ).fetchone()
        if not row:
            raise ValueError(
                "Submit your answers and reasoning before revealing the warm-up checks."
            )
        return [
            {
                "kind": item.kind,
                "correct": item.check(answer),
                "check": item.expected,
                "next_action": item.next_action,
            }
            for item, (answer, _) in zip(
                warmups(day), json.loads(row["responses"]), strict=True
            )
        ]
