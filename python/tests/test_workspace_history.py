import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from ebbifold.dashboard.navigation import workspace_index
from ebbifold.review.history import lab_history, review_history
from ebbifold.review.store import AttemptInput, SQLiteReviewStore
from ebbifold.workspaces import ExerciseIndex

ROOT = Path(__file__).resolve().parents[2]
PILOT = "E078-SEC2.1-RIEMANN-SUM"
COMPETENCY = "competency:e078:2.1:riemann-sums"


def test_dashboard_starters_and_test_directories_resolve_from_repo_root():
    # The original dashboard printed "julia/exercises/..." from the manifest.
    # From the repository root that path did not exist.
    for entry in workspace_index(ROOT)["entries"]:
        assert (ROOT / entry["starter"]).is_file(), entry["id"]
        assert (ROOT / entry["working_dir"]).is_dir(), entry["id"]


def legacy_manifest(tmp_path):
    legacy = {
        "id": PILOT,
        "title": "Riemann sums",
        "course_code": "E078",
        "status": "pilot",
        "competency_ids": [COMPETENCY],
        "workspace": "python/",
        "starter": "python/starter.py",
        "test_command": "python check.py",
    }
    julia = {
        **legacy,
        "id": f"{PILOT}-JULIA",
        "variant_of": PILOT,
        "workspace": "julia/",
        "starter": "julia/src/RiemannSums.jl",
        "test_command": "julia test/runtests.jl",
    }
    (tmp_path / "labs").mkdir()
    manifest = tmp_path / "labs/manifest.json"
    manifest.write_text(
        json.dumps(
            {
                "workspaces": {"julia": "julia/", "python": "python/"},
                "exercises": [legacy, julia],
            }
        )
    )
    return manifest, legacy, julia


def save_old_history(tmp_path):
    manifest, legacy, julia = legacy_manifest(tmp_path)
    old_index = ExerciseIndex(tmp_path)
    assert old_index.by_id[julia["id"]]["starter"] == "labs/julia/src/RiemannSums.jl"

    db = tmp_path / "legacy.sqlite3"
    store = SQLiteReviewStore(db)
    session = store.create_session("synthetic pre-migration session")
    date = datetime(2026, 10, 1, tzinfo=UTC)
    for item in (julia["id"], "bank:e078:2.1:riemann-methods:v1", "unregistered"):
        store.record_attempt(
            AttemptInput(
                session,
                item,
                "practice",
                False,
                date,
                concept_at_attempt=COMPETENCY if item != "unregistered" else None,
            )
        )
    store.complete_session(session)
    raw_before = [dict(row) for row in store.attempts()]

    return manifest, legacy, julia, db, store, raw_before


def move_manifest(manifest, legacy, julia):
    topic = "subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums"
    for entry, language in ((julia, "julia"), (legacy, "python")):
        entry.update(
            path_base="repo",
            topic_path=topic,
            language=language,
            recommended=language == "julia",
            working_dir=f"{topic}/{language}",
            starter=f"{topic}/{entry['starter']}",
        )
    manifest.write_text(
        json.dumps(
            {
                "workspaces": {"python": "python/", "julia": "julia/"},
                "exercises": [julia, legacy],
            }
        )
    )
    return topic


def test_older_history_survives_a_move_and_reordering(tmp_path):
    manifest, legacy, julia, db, store, raw_before = save_old_history(tmp_path)
    topic = move_manifest(manifest, dict(legacy), dict(julia))
    index = ExerciseIndex(tmp_path)
    history = {entry["record"]["item_id"]: entry for entry in review_history(db, index)}
    assert (
        history[julia["id"]]["implementation"]["starter"]
        == f"{topic}/julia/src/RiemannSums.jl"
    )
    assert history[julia["id"]]["topics"] == [{"id": PILOT, "path": topic}]
    concept_only = history["bank:e078:2.1:riemann-methods:v1"]
    assert concept_only["topics"] == history[julia["id"]]["topics"]
    assert concept_only["implementation"] is None
    assert history["unregistered"]["topics"] == []
    assert [dict(row) for row in store.attempts()] == raw_before


def test_lab_records_and_absent_database(tmp_path):
    legacy_manifest(tmp_path)
    index = ExerciseIndex(tmp_path)
    attempt = tmp_path / "attempt.json"
    attempt.write_text(json.dumps({"exercise_id": PILOT, "assistance_received": []}))
    assert lab_history(attempt, index)["implementation"]["language"] == "python"
    attempt.write_text(json.dumps({"exercise_id": "unknown"}))
    assert lab_history(attempt, index)["resolved"] is False
    missing = tmp_path / "missing.db"
    assert review_history(missing, index) == []
    assert not missing.exists()


def test_home_relative_history_uses_the_writers_database(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.setenv("USERPROFILE", str(tmp_path))
    _, _, _, db, _, _ = save_old_history(tmp_path)
    index = ExerciseIndex(tmp_path)
    assert review_history(Path("~") / db.name, index) == review_history(db, index)


def test_lab_history_requires_a_regular_json_file(tmp_path):
    legacy_manifest(tmp_path)
    index = ExerciseIndex(tmp_path)
    text_file = tmp_path / "attempt.txt"
    text_file.write_text(json.dumps({"exercise_id": PILOT}))
    directory = tmp_path / "attempt.json"
    directory.mkdir()
    for selection in (text_file, directory):
        with pytest.raises(ValueError, match="regular .json attempt file"):
            lab_history(selection, index)


@pytest.mark.parametrize("folder", [".", "./"])
def test_repository_root_is_a_valid_working_directory(tmp_path, folder):
    manifest, legacy, _ = legacy_manifest(tmp_path)
    exercise = {**legacy, "working_dir": folder, "path_base": "repo"}
    manifest.write_text(
        json.dumps({"workspaces": {"python": "python/"}, "exercises": [exercise]})
    )
    assert ExerciseIndex(tmp_path).by_id[PILOT]["working_dir"] == "."
