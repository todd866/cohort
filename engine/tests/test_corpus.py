"""Phase 2 corpus-layer gate tests.

These tests intentionally read the real frozen corpus. The corpus itself is the
contract: if one byte of content, release membership, citation provenance, or a
reviewed fingerprint drifts, admission must fail closed rather than partially
load a bank.
"""

import json
from pathlib import Path

import pytest

from ebbifold.corpus import (
    CorpusAdmissionError,
    admit_attempt_payload,
    admit_question_payload,
    load_cloze_cards,
    load_corpus,
    load_module_questions,
    load_step1_bank,
    load_step1_baseline,
    load_step1_corpus,
)
from ebbifold.corpus.fingerprint import BASELINE_MODULE
from ebbifold.corpus.validation import open_content_root

REPO_ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).parent / "fixtures"


def _attempt_payload(**overrides):
    payload = {
        "schemaVersion": 1,
        "attemptId": "attempt-1",
        "sessionId": "session-1",
        "questionId": "bank:usmle-step1:riemann-sum-definition:v1",
        "selectedLabel": "A",
        "isCorrect": True,
        "attemptNumber": 1,
        "answeredAt": "2026-11-27T06:00:00Z",
    }
    payload.update(overrides)
    return payload


@pytest.fixture(scope="module")
def snapshot():
    return load_corpus(REPO_ROOT)


def test_frozen_corpus_loads_with_zero_schema_failures(snapshot) -> None:
    assert snapshot.audit.counts.json_files == 34
    assert snapshot.audit.errors == []
    assert snapshot.audit.ok


def test_review_corpus_keeps_checkout_and_legacy_path_entry_points(tmp_path) -> None:
    packaged = REPO_ROOT / "engine/tests/fixtures/review-corpus/open-content"
    for root in (None, REPO_ROOT, REPO_ROOT / "open-content", packaged):
        assert open_content_root(root) == packaged
    legacy = tmp_path / "open-content"
    (legacy / "usmle" / "step1").mkdir(parents=True)
    (legacy / "modules").mkdir()
    assert open_content_root(tmp_path) == legacy
    assert open_content_root(legacy) == legacy


def test_published_corpus_counts_match_upstream(snapshot) -> None:
    counts = snapshot.audit.counts
    assert counts.step1_questions == 12
    assert counts.baseline_questions == 4
    assert counts.module_questions == 8
    assert counts.cloze_cards == 12


def test_loaders_expose_step1_baseline_modules_and_cards() -> None:
    assert len(load_step1_bank(REPO_ROOT)) == 12
    assert len(load_step1_baseline(REPO_ROOT)) == 4
    assert len(load_module_questions(REPO_ROOT)) == 8
    assert len(load_module_questions(REPO_ROOT, include_original=True)) == 11
    assert len(load_cloze_cards(REPO_ROOT)) == 12


def test_baseline_records_keep_manifest_order_and_module_tag(snapshot) -> None:
    corpus = load_step1_corpus(REPO_ROOT)
    baseline = load_step1_baseline(REPO_ROOT)
    assert [question.id for question in baseline] == list(corpus.baseline_question_ids)
    assert [question.id for question in snapshot.baseline_questions] == list(corpus.baseline_question_ids)
    assert all(BASELINE_MODULE in question.module_nodes for question in baseline)


def test_citation_and_answer_key_audit(snapshot) -> None:
    question_count = (
        len(snapshot.step1_questions)
        + len(snapshot.module_questions)
        + len(snapshot.original_module_questions)
    )
    assert snapshot.audit.citations_checked == question_count
    assert snapshot.audit.release_members_checked == (
        len(snapshot.step1_questions)
        + len(snapshot.module_questions)
        + len(snapshot.original_module_questions)
        + len(snapshot.cloze_cards)
    )
    assert snapshot.audit.step1_answer_key.issues == []
    assert snapshot.audit.baseline_answer_key.issues == []


def test_corrupted_fixture_record_is_rejected_by_admission_gate() -> None:
    payload = json.loads(
        (FIXTURES / "corrupted-question.v1.json").read_text(encoding="utf-8")
    )
    with pytest.raises(CorpusAdmissionError) as raised:
        admit_question_payload(
            payload,
            source="engine/tests/fixtures/corrupted-question.v1.json",
            repo_root=REPO_ROOT,
        )
    assert "exactly one correct option" in str(raised.value)


def test_attempt_record_schema_and_model_admit_a_valid_attempt() -> None:
    payload = _attempt_payload(timeToAnswerMs=4500)
    attempt = admit_attempt_payload(payload, repo_root=REPO_ROOT)
    assert attempt.question_id == payload["questionId"]
    assert attempt.attempt_number == 1


def test_image_media_requires_public_foss_licence() -> None:
    payload = json.loads(
        (FIXTURES / "corrupted-question.v1.json").read_text(encoding="utf-8")
    )
    payload["options"][0]["isCorrect"] = True
    payload["imageUrl"] = "/figures/usmle/step1/example.svg"
    payload["publicUsmle"]["media"] = {
        "kind": "asset",
        "assetId": "example",
        "job": "imaging",
        "showWhen": "always",
        "licence": {"cls": "verify", "id": "cc-by-4.0"},
        "attribution": "Example attribution",
    }
    with pytest.raises(CorpusAdmissionError) as raised:
        admit_question_payload(payload, repo_root=REPO_ROOT)
    assert "media licence verify/cc-by-4.0 is not approved FOSS" in str(raised.value)


def test_attempt_record_schema_rejects_timezone_free_timestamp() -> None:
    payload = _attempt_payload(answeredAt="2026-11-27T06:00:00")
    with pytest.raises(CorpusAdmissionError) as raised:
        admit_attempt_payload(payload, repo_root=REPO_ROOT)
    assert "date-time" in str(raised.value)


def test_attempt_record_schema_rejects_missing_answer_result() -> None:
    payload = _attempt_payload()
    del payload["isCorrect"]
    with pytest.raises(CorpusAdmissionError):
        admit_attempt_payload(payload, repo_root=REPO_ROOT)
