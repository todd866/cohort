"""Local constructed-response review using the existing review scheduler."""

from __future__ import annotations

import argparse
from datetime import UTC, datetime

from ebbifold.corpus.learning import LearningItem, load_e078_corpus
from ebbifold.corpus.schema import CorpusAdmissionError

from .engine import ReviewEngine
from .store import AttemptInput, SQLiteReviewStore, default_store_path


def _show_hint(item: LearningItem, count: int) -> int:
    if item.mode == "mastery":
        print("Hints are hidden during mastery checks.")
        return count
    if count == len(item.hints):
        print("All hints have been shown. Submit an answer to check it.")
        return count
    print(item.hints[count])
    return count + 1


def _grade_response(item: LearningItem, answer: str) -> tuple[bool, ...]:
    responses = answer.split(",")
    if not answer or len(responses) != len(item.answers):
        raise ValueError(f"Enter {len(item.answers)} answer(s), separated by commas.")
    return item.grade(responses)


def _read_answer() -> str | None:
    try:
        answer = input("answer> ").strip()
    except EOFError:
        return None
    return None if answer.casefold() in {"q", "quit", "exit"} else answer


def _read_responses(item: LearningItem):
    hint_count = 0
    for answer in iter(_read_answer, None):
        if answer.casefold() == "hint":
            hint_count = _show_hint(item, hint_count)
            continue
        yield answer, hint_count


def _grade_or_retry(item: LearningItem, answer: str) -> tuple[bool, ...]:
    try:
        return _grade_response(item, answer)
    except ValueError as error:
        print(error)
        return ()


def _show_feedback(item: LearningItem, correct_parts: tuple[bool, ...], *, worked: bool) -> None:
    for part, correct in zip(item.answers, correct_parts, strict=True):
        print(f"{part.label}: {'correct' if correct else 'incorrect'}")
    if not all(correct_parts):
        first = correct_parts.index(False)
        print(f"Recheck {item.answers[first].label} against the givens before trying again.")
    if worked:
        print(item.worked_solution)


def _answer_item(item: LearningItem) -> tuple[tuple[bool, ...], int] | None:
    print(f"\n{item.stem}")
    print("Answer order:", ", ".join(part.label for part in item.answers))
    for answer, hint_count in _read_responses(item):
        correct_parts = _grade_or_retry(item, answer)
        if correct_parts:
            return correct_parts, hint_count
    return None


def _independent_attempts(store: SQLiteReviewStore):
    return [row for row in store.attempts() if row["selected_label"] != "assisted"]


def _run_session(items: tuple[LearningItem, ...], args: argparse.Namespace) -> int:
    store = SQLiteReviewStore(args.db)
    mode = "mastery" if args.mastery else "practice"
    session_id = store.create_session(f"e078:{args.section}:{mode}")
    engine = ReviewEngine(items)
    independent_history = _independent_attempts(store)
    print(
        f"E078 {args.section} {mode}. Use integers, fractions, or exact decimals. Type quit to exit."
    )
    if mode == "practice":
        print(
            "Type hint for the next hint. Attempts after hints are recorded as assisted."
        )
    for _ in range(args.size):
        question = engine.next_question(store.attempts(session_id), independent_history)
        if question is None:
            break
        item = question.record
        if not isinstance(item, LearningItem):
            raise TypeError(f"Expected LearningItem, got {type(item).__name__}")
        started = datetime.now(UTC)
        outcome = _answer_item(item)
        if outcome is None:
            break
        correct_parts, hint_count = outcome
        answered = datetime.now(UTC)
        store.record_attempt(
            AttemptInput(
                session_id=session_id,
                item_id=item.id,
                selected_label="assisted" if hint_count else mode,
                is_correct=all(correct_parts),
                answered_at=answered,
                time_to_answer_ms=max(
                    0, int((answered - started).total_seconds() * 1000)
                ),
                difficulty_at_attempt=item.difficulty,
                concept_at_attempt=item.competency_id,
            )
        )
        _show_feedback(item, correct_parts, worked=args.worked_feedback)
        if not hint_count:
            independent_history = _independent_attempts(store)
    store.complete_session(session_id)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--section", default="2.1", help="course section number (default: 2.1)"
    )
    parser.add_argument(
        "--mastery",
        action="store_true",
        help="run independent checks with hints hidden",
    )
    parser.add_argument(
        "--size", type=int, default=8, help="maximum number of exercises"
    )
    parser.add_argument(
        "--db", default=str(default_store_path()), help="local SQLite review database"
    )
    parser.add_argument(
        "--audit",
        action="store_true",
        help="verify the full corpus without starting a session",
    )
    parser.add_argument("--worked-feedback", action="store_true",
                        help="show the worked solution only after each submitted answer is saved")
    args = parser.parse_args(argv)
    if args.size < 1:
        parser.error("--size must be positive")
    try:
        items = load_e078_corpus()
    except CorpusAdmissionError as error:
        parser.exit(2, f"E078 corpus rejected:\n{error}\n")
    if args.audit:
        print(
            f"Admitted {len(items)} E078 items across {len({item.section_id for item in items})} sections."
        )
        return 0
    mode = "mastery" if args.mastery else "practice"
    selected = tuple(
        item
        for item in items
        if item.section_id == f"section:e078:{args.section}" and item.mode == mode
    )
    if not selected:
        parser.error(f"no admitted {mode} items for E078 section {args.section}")
    return _run_session(selected, args)


if __name__ == "__main__":
    raise SystemExit(main())
