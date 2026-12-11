import json
from fractions import Fraction
from pathlib import Path

import pytest
from ebbifold.corpus.fingerprint import canonicalize, sha256_json
from ebbifold.corpus.learning import (
    CORPUS_PATH,
    admit_learning_payload,
    load_e078_corpus,
)
from ebbifold.corpus.schema import CorpusAdmissionError
from ebbifold.learning_registry import load_registry
from ebbifold.review.learning_cli import main
from ebbifold.review.store import SQLiteReviewStore

ROOT = Path(__file__).resolve().parents[2]


def _payload():
    return json.loads((ROOT / CORPUS_PATH).read_text(encoding="utf-8"))


def _admit(payload):
    return admit_learning_payload(payload, repo_root=ROOT, source="test release")


def _resign(payload, item):
    payload["verifiedDigests"][item["id"]] = sha256_json(canonicalize(item))


def test_e078_release_covers_study_gate_and_reuses_registry_and_lab_ids():
    items = load_e078_corpus(ROOT)
    section = load_registry(ROOT).get_section("section:e078:2.1")
    first_slice = [
        item for item in items if item.section_id == section["section"]["id"]
    ]
    assert {item.competency_id for item in first_slice} == set(
        section["section"]["competencyIds"]
    )
    assert len([item for item in first_slice if item.mode == "practice"]) == 8
    assert len([item for item in first_slice if item.mode == "mastery"]) == 1
    assert {item.section_id.rsplit(":", 1)[-1] for item in items} == {
        "2.1",
        "3.1",
        "5.3",
        "7.1",
        "8.5",
    }


def test_riemann_lab_and_registry_link_to_admitted_items():
    section = load_registry(ROOT).get_section("section:e078:2.1")
    by_id = {item.id: item for item in load_e078_corpus(ROOT)}
    lab = json.loads((ROOT / "subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/lesson.json").read_text())
    assert set(lab["corpusExamples"]) <= by_id.keys()
    method_example = by_id[lab["corpusExamples"][0]]
    assert method_example.competency_id in lab["competencyIds"]
    assert method_example.grade(["26/16", "3.125", "37/16"]) == (True, True, True)
    for resource in section["resources"]:
        if "#" in (resource["contentRef"] or ""):
            assert resource["contentRef"].split("#", 1)[1] in by_id


def test_mastery_rule_agrees_with_independent_rectangle_arithmetic_and_tolerance():
    mastery = next(item for item in load_e078_corpus(ROOT) if item.mode == "mastery")
    midpoints = [Fraction(7, 6), Fraction(3, 2), Fraction(11, 6)]
    midpoint_sum = sum((6 - x**2) / 3 for x in midpoints)
    assert midpoint_sum == mastery.answers[2].value
    assert midpoint_sum - Fraction(11, 3) == mastery.answers[3].value
    assert mastery.grade(["11/6", "112/27", "397/108", "0.0093"]) == (
        True,
        True,
        True,
        True,
    )
    assert mastery.grade(["11/6", "112/27", "397/108", "0.0092"])[-1] is False


@pytest.mark.parametrize(
    "change, expected",
    [
        ("rights", "licence"),
        ("stale digest", "verified digest"),
        ("wrong math", "exact verification fixture"),
        ("deduplication", "duplicate prompt"),
        ("prerequisites", "prerequisites differ"),
    ],
)
def test_learning_admission_rejects_bad_content(change, expected):
    payload = _payload()
    first, second = payload["items"][:2]
    if change == "rights":
        first["provenance"]["licence"] = "unknown"
    elif change == "stale digest":
        first["workedSolution"] += " Changed after verification."
    elif change == "wrong math":
        first["answers"][0]["value"] = "17"
        _resign(payload, first)
    elif change == "deduplication":
        second["stem"] = f"\t{first['stem'].upper()}  "
        _resign(payload, second)
    else:
        first["prerequisiteIds"].append("competency:missing")
        _resign(payload, first)
    with pytest.raises(CorpusAdmissionError, match=expected):
        _admit(payload)


def test_existing_scheduler_runs_practice_and_independent_mastery(
    tmp_path, monkeypatch, capsys
):
    db = tmp_path / "e078.sqlite3"
    answers = iter(
        [
            "hint",
            "28/3",
            "hint",
            "11/0,112/27,397/108,0.0093",
            "11/6,112/27,397/108,0.0093",
        ]
    )
    monkeypatch.setattr("builtins.input", lambda _: next(answers))
    assert main(["--section", "3.1", "--size", "1", "--db", str(db)]) == 0
    practice_output = capsys.readouterr().out
    assert "Determine which curve is higher" in practice_output
    assert main(["--mastery", "--db", str(db)]) == 0
    mastery_output = capsys.readouterr().out
    assert "Hints are hidden" in mastery_output
    assert "Sketch the three subintervals" not in mastery_output
    assert "third midpoint has a zero denominator" in mastery_output
    assert "signed midpoint error: correct" in mastery_output

    rows = SQLiteReviewStore(db).attempts()
    assert [(row["selected_label"], row["is_correct"]) for row in rows] == [
        ("assisted", 1),
        ("mastery", 1),
    ]
    assert (
        rows[1]["concept_at_attempt"] == "competency:e078:2.1:mathematical-verification"
    )


def _default_practice_items():
    return [
        item
        for item in load_e078_corpus(ROOT)
        if item.section_id == "section:e078:2.1" and item.mode == "practice"
    ]


def test_default_review_runs_all_eight_practice_items(tmp_path, monkeypatch, capsys):
    db = tmp_path / "practice.sqlite3"
    practice = _default_practice_items()

    def respond(_):
        prompt = capsys.readouterr().out
        item = next(item for item in practice if item.stem in prompt)
        return ",".join(str(part.value) for part in item.answers)

    monkeypatch.setattr("builtins.input", respond)
    assert main(["--db", str(db)]) == 0
    store = SQLiteReviewStore(db)
    rows = store.attempts()
    assert len(rows) == len(practice)
    assert {row["item_id"] for row in rows} == {item.id for item in practice}
    assert all(
        (row["selected_label"], row["is_correct"]) == ("practice", 1) for row in rows
    )
    assert store.session(rows[0]["session_id"])["status"] == "completed"


def test_review_concepts_use_admitted_prerequisite_links():
    from ebbifold.review.engine import _concept_inputs

    items = _default_practice_items()
    concepts = {concept["id"]: concept for concept in _concept_inputs(items)}
    assert concepts["competency:e078:2.1:summation-properties"]["prerequisiteIds"] == [
        "competency:e078:2.1:sigma-notation"
    ]
