import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from fractions import Fraction

import pytest

from ebbifold.corpus.learning import load_e078_corpus
from ebbifold.review import learning_cli
from ebbifold.review.daily_items import COMPETENCY, PILOT, VARIATIONS, warmups
from ebbifold.review.daily_store import DailyStudy
from ebbifold.review.history import review_history
from ebbifold.review.store import AttemptInput, SQLiteReviewStore
from ebbifold.study import main
from ebbifold.workspaces import ExerciseIndex


@pytest.fixture
def local(tmp_path):
    clock = [date(2026, 10, 1)]
    return DailyStudy(tmp_path / "synthetic.sqlite3", lambda: clock[0]), clock


def answer_for(variation):
    # Independent verification from the individual sample coordinates. Compare
    # against the signed antiderivative, calculated from the problem's givens.
    start, end = variation.start, variation.start + variation.length
    width = Fraction(variation.length, variation.count)
    positions = {"left": 0, "right": 1, "midpoint": Fraction(1, 2)}
    sign, constant = (
        (-1, end**2 + variation.offset)
        if variation.decreasing
        else (1, variation.offset)
    )
    offset = positions[variation.method]
    area = sum(
        width * (sign * (start + (i + offset) * width) ** 2 + constant)
        for i in range(variation.count)
    )
    exact = sign * Fraction(end**3 - start**3, 3) + constant * variation.length
    direction = "over" if area > exact else "under" if area < exact else "exact"
    return f"{width},{area},{direction}"


def submit(study, item, help_used="none", **kwargs):
    return study.submit(
        item["item_id"],
        answer=answer_for(VARIATIONS[item["item_id"]]),
        explanation="Synthetic comparison of sample heights and rectangle areas.",
        help_used=help_used,
        **kwargs,
    )


def test_all_pilot_variations_have_distinct_prompts_and_verified_answers():
    assert len(VARIATIONS) == len({v.prompt for v in VARIATIONS.values()}) == 648
    assert all(all(v.grade(answer_for(v))) for v in VARIATIONS.values())


def test_no_answer_keys_before_submission_or_after_empty_explanation(local):
    study, _ = local
    open_item = study.start()
    assert set(open_item) == {
        "item_id",
        "competency_id",
        "day",
        "exercise_id",
        "retry_of",
        "resumed",
        "prompt",
    }
    assert study.start()["item_id"] == open_item["item_id"]
    with pytest.raises(ValueError, match="explanation"):
        study.submit(
            open_item["item_id"], answer="0,0,over", explanation=" ", help_used="none"
        )
    with pytest.raises(ValueError, match="first"):
        study.feedback(open_item["item_id"], worked=True)
    wrong = study.submit(
        open_item["item_id"],
        answer="0,0,over",
        explanation="Synthetic first response.",
        help_used="none",
    )
    assert not wrong["correct"]
    assert "Width check failed" in wrong["next_action"]
    assert "check_values" not in wrong
    assert study.feedback(open_item["item_id"], worked=True)["rectangles"]
    with pytest.raises(ValueError, match="permanent"):
        submit(study, open_item)


def test_agent_edited_work_and_retry_are_separate_from_independent_baseline(local):
    study, _ = local
    first = study.start(exercise_id=f"{PILOT}-JULIA")
    with pytest.raises(ValueError, match="Describe"):
        submit(study, first, agent_roles=("implementation",))
    submit(
        study,
        first,
        "AI edited the synthetic implementation",
        agent_roles=("implementation",),
    )
    assert study.plan() == []
    retry = study.start(retry_of=first["item_id"])
    with pytest.raises(ValueError, match="assisted retry"):
        submit(study, retry)
    submit(study, retry, "Synthetic hint from reviewer")
    assert study.plan() == []
    baseline = study.start()
    submit(study, baseline)
    history = {
        v["record"]["item_id"]: v for v in review_history(study.path, ExerciseIndex())
    }
    initial = history[first["item_id"]]
    assert initial["implementation"]["language"] == "julia"
    assert (
        initial["record"]["contributions"]["implementation"]
        == "agent-created-or-edited"
    )
    assert initial["record"]["contributions"]["tests"] == "agent"
    assert initial["record"]["contributions"]["teach_back"] == "not-submitted"
    assert history[baseline["item_id"]]["record"]["independent"]
    assert history[retry["item_id"]]["record"]["retry_of"] == first["item_id"]


def test_fixed_due_dates_include_late_submission_and_assisted_retry(local):
    study, clock = local
    base = study.start()
    submit(study, base)
    dates = ["2026-10-02", "2026-10-08", "2026-10-31"]
    assert [s["due_on"] for s in study.plan()] == dates
    assert all(
        s["status"] == "pending" and s["baseline"] == base["item_id"]
        for s in study.plan()
    )
    with pytest.raises(ValueError, match="No independent retest"):
        study.start(day=7)
    clock[0] = date(2026, 10, 2)
    assert study.plan()[0]["status"] == "due"
    clock[0] = date(2026, 10, 4)
    assert study.plan()[0]["status"] == "missed"
    late = study.start(day=1)
    submit(study, late, "Synthetic instructor cue")
    slot = study.plan()[0]
    assert slot["status"] == "assisted"
    assert slot["overdue_for_independent_check"]
    independent = study.start(day=1)
    submit(study, independent)
    slot = study.plan()[0]
    assert slot["status"] == "independently-completed"
    assert [(a["answered_on"], a["timing"]) for a in slot["attempts"]] == [
        ("2026-10-04", "late")
    ] * 2
    retry = study.start(retry_of=late["item_id"])
    submit(study, retry, "Synthetic review of the worked comparison")
    slot = study.plan()[0]
    assert slot["attempts"][-1]["retry_of"] == late["item_id"]
    assert slot["status"] == "independently-completed"
    complete_remaining_dates(study, clock)
    plan = study.plan()
    assert [s["due_on"] for s in plan] == dates
    assert all(s["status"] == "independently-completed" for s in plan)
    assert len({base["item_id"], *retained_item_ids(plan)}) == 6


def retained_item_ids(plan):
    return [attempt["item_id"] for slot in plan for attempt in slot["attempts"]]


def complete_remaining_dates(study, clock):
    for day, when in ((7, date(2026, 10, 8)), (30, date(2026, 10, 31))):
        clock[0] = when
        item = study.start()
        assert (item["day"], item["competency_id"]) == (day, COMPETENCY)
        submit(study, item)


def test_paper_preserves_original_bytes_and_separate_dated_corrections(local, tmp_path):
    study, clock = local
    scan = tmp_path / "drawing.png"
    scan.write_bytes(b"synthetic original")
    original = study.save_paper(PILOT, file=scan)
    clock[0] = date(2026, 10, 4)
    scan.write_bytes(b"synthetic correction")
    correction = study.save_paper(
        PILOT, file=scan, original_id=original, error_note="I used the wrong endpoint."
    )
    study.save_paper(PILOT, notebook="Notebook B page 9")
    entries = study.papers(PILOT)
    assert [(r["original_id"], r["recorded_on"]) for r in entries] == [
        (None, "2026-10-01"),
        (original, "2026-10-04"),
        (None, "2026-10-04"),
    ]
    assert entries[1]["error_note"] == "I used the wrong endpoint."
    for row, expected in (
        (original, b"synthetic original"),
        (correction, b"synthetic correction"),
    ):
        dest = tmp_path / str(row)
        study.export_paper(row, dest)
        assert dest.read_bytes() == expected
        with pytest.raises(FileExistsError):
            study.export_paper(row, dest)
    with pytest.raises(ValueError, match="earlier original"):
        study.save_paper(
            "unrelated",
            notebook="page 10",
            original_id=original,
            error_note="Wrong units.",
        )


def test_daily_warmup_requires_reasoning_before_opt_in_check(local):
    study, clock = local
    day = clock[0]
    prompts = warmups(day)
    assert [item.kind for item in prompts] == ["arithmetic", "estimation", "algebra"]
    with pytest.raises(ValueError, match="before revealing"):
        study.warmup_feedback(day)
    answers = [
        (",".join(map(str, item.expected)), "synthetic mental prediction")
        for item in prompts
    ]
    with pytest.raises(ValueError, match="reasoning"):
        study.save_warmup(day, [(answers[0][0], ""), *answers[1:]], "none")
    study.save_warmup(day, answers, "none")
    assert all(r["correct"] for r in study.warmup_feedback(day))
    with pytest.raises(ValueError, match="already"):
        study.save_warmup(day, answers, "none")


def test_terminal_daily_check_and_history(tmp_path, monkeypatch, capsys):
    db = str(tmp_path / "terminal.db")
    assert main(["daily", "--db", db]) == 0
    opening = capsys.readouterr().out
    assert "Sketch four left rectangles" in opening
    assert "RiemannSums.jl" in opening
    assert "width 1/" not in opening
    prompts = iter(["0,0,over", "Synthetic reason", "none"])
    monkeypatch.setattr("builtins.input", lambda _: next(prompts))
    assert main(["check", "--db", db]) == 0
    assert "Width check failed" in capsys.readouterr().out
    assert main(["history", "--db", db]) == 0
    row = json.loads(capsys.readouterr().out)[0]
    assert row["record"]["explanation"] == "Synthetic reason"
    assert row["record"]["answer"] == "0,0,over"
    assert row["record"]["help"] == "none"
    assert row["implementation"] is None
    assert row["topics"][0]["id"] == PILOT


def test_concurrent_opens_reserve_a_single_prompt_and_submission(local):
    study, _ = local
    with ThreadPoolExecutor(max_workers=2) as workers:
        first, second = [
            call.result()
            for call in (workers.submit(study.start), workers.submit(study.start))
        ]
        deliveries = [workers.submit(submit, study, item) for item in (first, second)]
    assert first["item_id"] == second["item_id"]
    assert {first["resumed"], second["resumed"]} == {False, True}
    assert sum(call.exception() is None for call in deliveries) == 1
    assert len(study.plan()) == 3


def test_terminal_warmup_and_correction_commands(tmp_path, monkeypatch, capsys):
    db = str(tmp_path / "daily.sqlite3")
    answers = iter(["0", "synthetic", "0", "synthetic", "0,0", "synthetic", "none"])
    monkeypatch.setattr("builtins.input", lambda _: next(answers))
    assert main(["warmup", "--db", db]) == 0
    assert "check_values" not in capsys.readouterr().out
    assert main(["warmup", "--reveal", "--db", db]) == 0
    assert all(not part["correct"] for part in json.loads(capsys.readouterr().out))
    assert main(["paper", "original", "--notebook", "A p4", "--db", db]) == 0
    original = str(json.loads(capsys.readouterr().out)["paper_id"])
    assert (
        main(
            [
                "paper",
                "correct",
                original,
                "--notebook",
                "A p5",
                "--error",
                "Wrong endpoint.",
                "--db",
                db,
            ]
        )
        == 0
    )
    capsys.readouterr()
    assert main(["paper", "list", "--db", db]) == 0
    assert [paper["notebook"] for paper in json.loads(capsys.readouterr().out)] == [
        "A p4",
        "A p5",
    ]


def test_existing_practice_shows_worked_solution_only_on_request(
    tmp_path, monkeypatch, capsys
):
    item = next(
        item for item in load_e078_corpus() if item.section_id == "section:e078:3.1"
    )
    args = ["--section", "3.1", "--size", "1", "--db", str(tmp_path / "bank.db")]
    monkeypatch.setattr("builtins.input", lambda _: "0")
    assert learning_cli.main(args) == 0
    assert item.worked_solution not in capsys.readouterr().out
    assert learning_cli.main([*args, "--worked-feedback"]) == 0
    assert item.worked_solution in capsys.readouterr().out

def test_mixed_history_orders_timed_records_and_retains_date_only_history(tmp_path):
    db = tmp_path / "chronology.sqlite3"
    before = datetime(2026, 10, 5, 14).astimezone()
    middle = before.replace(hour=15)
    after = before.replace(hour=16)
    old = DailyStudy(db, lambda: before.date())
    initial = old.start()
    submit(old, initial, "synthetic old submission")
    # Recreate the published pre-timestamp schema. Reading history must also
    # work for a DB that the current writer has never opened.
    with old.connection(write=True) as conn:
        conn.execute("ALTER TABLE study_responses DROP COLUMN answered_at")
    index = ExerciseIndex()
    assert review_history(db, index)[0]["record"]["answered_at"] == "2026-10-05"

    timed = DailyStudy(db, lambda: middle)
    current = timed.start()
    submit(timed, current)
    bank = SQLiteReviewStore(db)
    session = bank.create_session("synthetic history")
    for name, when in (("morning", before), ("afternoon", after)):
        bank.record_attempt(AttemptInput(session, name, "practice", False, when))

    rows = [entry["record"] for entry in review_history(db, index)]
    assert [r["item_id"] for r in rows] == ["morning", current["item_id"], "afternoon", initial["item_id"]]
    assert rows[1]["answered_at"] == middle.isoformat()


def test_private_file_selection_validates_regular_files_and_preserves_destinations(local, tmp_path):
    study, _ = local
    with pytest.raises(ValueError, match="regular"):
        study.save_paper(PILOT, file=tmp_path)
    with pytest.raises(FileNotFoundError):
        study.save_paper(PILOT, file=tmp_path / "missing.jpg")
    original = study.save_paper(PILOT, notebook="page 1")
    output = tmp_path / "paper.jpg"
    with pytest.raises(ValueError, match="no file"):
        study.export_paper(original, output)
    assert not output.exists()
