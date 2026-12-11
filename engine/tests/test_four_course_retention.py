"""Synthetic learner records and independent checks of the published transfer prompts."""

import json
import re
import sqlite3
from contextlib import closing
from datetime import date, timedelta
from fractions import Fraction

import pytest
from fastapi.testclient import TestClient

from ebbifold.dashboard.api import app
from ebbifold.dashboard.navigation import review_status
from ebbifold.review.check_catalog import BY_COMPETENCY, BY_COURSE
from ebbifold.review.daily_store import DailyStudy
from ebbifold.review.history import review_history
from ebbifold.study import main
from ebbifold.workspaces import ExerciseIndex


def sql_result(prompt):
    sample = prompt.split("including any repetitions: ", 1)[1].split(". Predict", 1)[0]
    rows = [
        (key, None if value == "NULL" else int(value))
        for key, value in re.findall(r"\(([AB]), (NULL|\d+)\)", sample)
    ]
    query = prompt.split("\n", 1)[1].split(";\n", 1)[0]
    with closing(sqlite3.connect(":memory:")) as db:
        db.executescript(
            "CREATE TABLE station(id); CREATE TABLE reading(station, value);"
            "INSERT INTO station VALUES('A'),('B'),('C');"
        )
        db.executemany("INSERT INTO reading VALUES(?,?)", rows)
        return db.execute(query).fetchone()


def matrix_result(prompt):
    pairs = [
        (int(score), int(label))
        for score, label in re.findall(r"\((\d+), ([01])\)", prompt)
    ]
    cutoff = int(re.search(r"Raise the cutoff from \d+ to (\d+)", prompt)[1])
    outcomes = [(score >= cutoff, label) for score, label in pairs]
    false_positives = outcomes.count((True, 0))
    false_negatives = outcomes.count((False, 1))
    true_positives = outcomes.count((True, 1))
    return (
        false_positives,
        false_negatives,
        Fraction(true_positives, true_positives + false_positives),
    )


def navigation_result(prompt):
    viewport = int(re.search(r"viewport is (\d+)px", prompt)[1])
    breakpoint = int(re.search(r"max-width: (\d+)px", prompt)[1])
    count = int(re.search(r"press Tab (\d+) times", prompt)[1])
    source = re.findall(r'<a href="#s(\d+)"(.*?)>', prompt)
    narrow = viewport <= breakpoint
    visible = [
        number for number, attrs in source if not (narrow and 'class="extra"' in attrs)
    ]
    return len(visible), len(visible) if narrow else 1, int(visible[count - 1])


COURSES = {"D276": navigation_result, "D426": sql_result, "E077": matrix_result}


def solution(course, item):
    return ",".join(map(str, COURSES[course](item["prompt"])))


@pytest.mark.parametrize("course", COURSES)
def test_bounded_collection_matches_independent_results_from_its_printed_givens(course):
    items = BY_COURSE[course].items
    assert len(items) == len({item.prompt for item in items.values()}) >= 30
    for item in items.values():
        parts = tuple(COURSES[course](item.prompt))
        right = ",".join(map(str, parts))
        assert item.feedback(right)["correct"]
        for index in range(3):
            wrong = list(parts)
            wrong[index] += 1
            result = item.feedback(",".join(map(str, wrong)))
            assert (
                not result["correct"] and result["next_action"] == item.actions[index]
            )
        assert item.feedback(right, worked=True)["worked_steps"]


@pytest.fixture
def study_clock(tmp_path):
    clock = [date(2026, 10, 1)]
    return DailyStudy(tmp_path / "synthetic.sqlite3", lambda: clock[0]), clock


def submit(study, item, help_used="none", **ownership):
    course = BY_COMPETENCY[item["competency_id"]].course
    return study.submit(
        item["item_id"],
        answer=solution(course, item),
        explanation="Synthetic test of the printed inputs.",
        help_used=help_used,
        **ownership,
    )


@pytest.mark.parametrize("course", COURSES)
def test_independent_baseline_and_separate_assisted_retry_for_each_course(
    study_clock, course
):
    study, clock = study_clock
    first = study.start(course=course)
    assert not study.plan(course) and first == {
        **study.start(course=course),
        "resumed": False,
    }
    with pytest.raises(ValueError, match="first"):
        study.feedback(first["item_id"], worked=True)
    submit(study, first, "A synthetic hint", agent_roles=("interpretation",))
    assert not study.plan(course)
    baseline = study.start(course=course)
    submit(study, baseline)
    check_late_review(study, clock, course, baseline)
    seen = {first["item_id"], baseline["item_id"]}
    for slot in study.plan(course):
        clock[0] = max(clock[0], date.fromisoformat(slot["due_on"]))
        retest = study.start(course=course, day=slot["day"])
        assert retest["item_id"] not in seen
        seen.add(retest["item_id"])
        submit(study, retest)
    assert all(
        slot["status"] == "independently-completed" for slot in study.plan(course)
    )
    assert [slot["due_on"] for slot in study.plan(course)] == [
        "2026-10-02",
        "2026-10-08",
        "2026-10-31",
    ]


def check_late_review(study, clock, course, baseline):
    clock[0] = date(2026, 10, 4)
    assert study.plan(course)[0]["status"] == "missed"
    late = study.start(course=course, day=1)
    submit(study, late, "Test-only reviewer cue")
    retry = study.start(retry_of=late["item_id"])
    with pytest.raises(ValueError, match="assisted retry"):
        submit(study, retry)
    submit(study, retry, "Test-only worked comparison")
    slot = study.plan(course)[0]
    assert slot["baseline"] == baseline["item_id"] and slot["status"] == "assisted"
    assert [a["timing"] for a in slot["attempts"]] == ["late", "late"]
    assert slot["attempts"][1]["retry_of"] == late["item_id"]


def test_staggered_course_plans_preserve_existing_e078_baseline_and_old_dates(
    study_clock,
):
    study, clock = study_clock
    original = study.start()
    study.submit(
        original["item_id"],
        answer="0,0,over",
        explanation="Historic fixture",
        help_used="none",
    )
    baseline = [(s["day"], s["baseline"], s["due_on"]) for s in study.plan("E078")]
    for offset, course in enumerate(COURSES, start=1):
        clock[0] += timedelta(days=1)
        item = study.start(course=course)
        submit(study, item)
        due = date.fromisoformat(study.plan(course)[0]["due_on"])
        assert due == date(2026, 10, 2) + timedelta(days=offset)
        with pytest.raises(ValueError, match="original check"):
            study.start(course="E078", retry_of=item["item_id"])
    assert [
        (s["day"], s["baseline"], s["due_on"]) for s in study.plan("E078")
    ] == baseline
    assert len(study.plan()) == 12
    assert review_status(study.path, today=date(2026, 10, 4))["due_count"] == 3


def test_course_and_answer_validation_leave_attempt_and_history_open(study_clock):
    study, _ = study_clock
    with pytest.raises(ValueError, match="Choose a course"):
        study.start(course="OTHER")
    with pytest.raises(ValueError, match="implementation"):
        study.start(course="D426", exercise_id="E078-SEC2.1-RIEMANN-SUM-JULIA")
    item = study.start(course="D426")
    with pytest.raises(ValueError, match="separated by commas"):
        study.submit(
            item["item_id"], answer="3", explanation="One number", help_used="none"
        )
    assert not study.plan() and study.start(course="D426")["resumed"]


@pytest.mark.parametrize("course", COURSES)
def test_dashboard_and_cli_resume_and_submit_the_same_course_item(
    tmp_path, monkeypatch, capsys, course
):
    path = tmp_path / "synthetic.sqlite3"
    monkeypatch.setenv("EBBIFOLD_REVIEW_DB", str(path))
    with TestClient(app) as client:
        home = client.get("/")
        token = re.search(r'name="token" value="([^"]+)"', home.text)[1]
        assert f'<option value="{course}">' in home.text
        page = client.post("/daily/check/open", data={"token": token, "course": course})
        item_id = re.search(r'action="/daily/check/([^"]+)/submit"', page.text)[1]
        assert BY_COURSE[course].answer_label in page.text
        assert (
            client.get(f"/daily/check/{item_id}/feedback?worked=true").status_code
            == 400
        )
        finish_from_cli(course, item_id, monkeypatch, capsys)
        assert client.get(f"/daily/check/{item_id}/feedback?worked=true").is_success
        assert course + " · Day 1" in client.get("/").text
        course_page = client.get("/courses/course:" + course.lower()).text
        assert "Independent submissions 1, independently correct 1, assisted 0" in course_page
        assert course + " · Day 30" in course_page
    record = review_history(path, ExerciseIndex())[0]["record"]
    assert (
        record["course"] == course
        and record["source_lesson"] == BY_COURSE[course].lesson
    )


def finish_from_cli(course, item_id, monkeypatch, capsys):
    prompt = BY_COURSE[course].items[item_id].prompt
    inputs = iter(
        (solution(course, {"prompt": prompt}), "Synthetic CLI reasoning", "none")
    )
    monkeypatch.setattr("builtins.input", lambda _: next(inputs))
    assert (
        main(["check", "--course", course.lower(), "--learner-role", "teach_back"]) == 0
    )
    report = capsys.readouterr().out
    assert f"Resuming {item_id}" in report and '"independent": true' in report
    assert main(["plan", "--course", course]) == 0
    assert {slot["competency_id"] for slot in json.loads(capsys.readouterr().out)} == {
        BY_COURSE[course].competency
    }
