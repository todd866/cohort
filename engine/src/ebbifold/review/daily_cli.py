"""Terminal route for calculator-free practice, independent work and private paper."""

from __future__ import annotations

import argparse
from pathlib import Path

from ebbifold.workspaces import ExerciseIndex

from .check_catalog import BY_COMPETENCY, BY_COURSE, COLLECTIONS
from .daily_items import PAPER_PROMPT, PILOT, warmups
from .daily_store import RETEST_DAYS, DailyStudy
from .store import default_store_path
from .study_evidence import LEARNER_ROLES


def _db(parser: argparse.ArgumentParser) -> None:
    parser.add_argument(
        "--db", type=Path, default=default_store_path(), help="private SQLite history"
    )


def add_commands(commands) -> None:
    daily = commands.add_parser("daily", help="open today's paper-first route")
    warmup = commands.add_parser(
        "warmup", help="commit three calculator-free predictions"
    )
    warmup.add_argument(
        "--reveal", action="store_true", help="show checks for today's saved answers"
    )
    check = commands.add_parser("check", help="open or resume a fresh skill check")
    check.add_argument(
        "--day", type=int, choices=RETEST_DAYS, help="choose a due review day"
    )
    check.add_argument(
        "--retry", metavar="ITEM", help="record a separate assisted retry"
    )
    check.add_argument(
        "--exercise", help="implementation used, if any (stable exercise ID)"
    )
    check.add_argument(
        "--learner-role",
        choices=LEARNER_ROLES,
        action="append",
        default=[],
        help="optional additional work personally completed",
    )
    feedback = commands.add_parser(
        "feedback", help="inspect feedback on a submitted check"
    )
    feedback.add_argument("item")
    feedback.add_argument(
        "--worked", action="store_true", help="also show the reference calculation"
    )
    plan = commands.add_parser(
        "plan", help="show anchored retests, missed dates and recorded outcomes"
    )
    for parser in (check, plan):
        parser.add_argument("--course", choices=BY_COURSE, type=str.upper,
                            help="course for this check or review plan")
    for parser in (daily, warmup, check, feedback, plan):
        _db(parser)
    _paper_commands(commands)


def _paper_commands(commands) -> None:
    paper = commands.add_parser(
        "paper", help="preserve a handwritten original or append a correction"
    )
    actions = paper.add_subparsers(dest="paper_action", required=True)
    original, correction, listing, export = (actions.add_parser(name) for name in ("original", "correct", "list", "export"))
    for action in (original, correction, listing, export):
        _db(action)
    for action in (original, correction, listing):
        action.add_argument("--topic", default=PILOT, help="a topic or implementation ID")
    for action in (original, correction):
        action.add_argument("--notebook", help="a local notebook and page reference")
        action.add_argument("--file", type=Path, help="selected local handwriting file to preserve")
    correction.add_argument("original_id", type=int)
    correction.add_argument("--error", required=True, help="a sentence explaining the error")
    export.add_argument("paper_id", type=int)
    export.add_argument("destination", type=Path, help="a new private output file")


def _route(study: DailyStudy, index: ExerciseIndex) -> None:
    print(f"Daily study · {study.clock()}\n\nCalculator-free warm-up")
    for item in warmups(study.clock()):
        print(f"- {item.prompt}")
    print(
        "Run 'warmup' to save your answers and reasoning, then 'warmup --reveal' to check them."
    )
    print(f"\nOn paper\n{PAPER_PROMPT}")
    julia = index.by_id[f"{PILOT}-JULIA"]
    if julia["topic_path"]:
        print(f"Lesson: {julia['topic_path']}/README.md")
    print(
        f"Open {julia['starter']}\nRun {julia['test_command']} from {julia['working_dir']}."
    )
    print(
        "\nUse 'paper original' for your notebook or scan and 'paper correct' to append a correction."
    )
    print("\nAfter a course lab, choose its original independent check:")
    for collection in COLLECTIONS:
        print(f"- check --course {collection.course}: {collection.title}. {collection.scope}")
        if (index.root / collection.lesson).is_file():
            print("  Lesson:", collection.lesson)
    _show_plan(study.plan())


def _show_plan(slots: list[dict]) -> None:
    print("\nIndependent checks")
    if not slots:
        print("Run 'check' to establish your first independent baseline.")
        return
    for slot in slots:
        course = BY_COMPETENCY[slot["competency_id"]].course
        print(f"{course} day {slot['day']}: {slot['due_on']} · {slot['status']}")
    print("Run 'check --course CODE' for that course's oldest due check or add '--day 7'.")


def _take_warmup(study: DailyStudy, reveal: bool) -> list[dict] | None:
    day = study.clock()
    if reveal:
        return study.warmup_feedback(day)
    responses = []
    for item in warmups(day):
        print(item.prompt)
        responses.append(
            (input("Your answer> "), input("Mental strategy or prediction> "))
        )
    help_used = input("Actual help received (explicitly enter none if unaided)> ")
    study.save_warmup(day, responses, help_used)
    print("Saved. Use 'warmup --reveal' when you want to compare.")
    return None


def _take_check(args: argparse.Namespace, study: DailyStudy) -> dict | None:
    item = study.start(course=args.course, day=args.day, retry_of=args.retry, exercise_id=args.exercise)
    print(
        f"{'Resuming' if item['resumed'] else 'Opening'} {item['item_id']}\n{item['prompt']}"
    )
    print(
        "For an independent check, work unaided. Type quit to leave this prompt open."
    )
    answer = input("Answer> ").strip()
    if answer.casefold() in {"quit", "q", "exit"}:
        return None
    explanation = input("Your reasoning> ")
    help_used = input(
        "Actual help received (explicitly enter none if unaided)> "
    ).strip()
    roles = ()
    if help_used and help_used.casefold() != "none":
        roles = tuple(
            input(
                "Agent-created/edited roles (derivation implementation interpretation teach_back), or Enter> "
            ).split()
        )
    return study.submit(
        item["item_id"],
        answer=answer,
        explanation=explanation,
        help_used=help_used,
        learner_roles=tuple(args.learner_role),
        agent_roles=roles,
    )


def _paper(args: argparse.Namespace, study: DailyStudy, index: ExerciseIndex):
    if args.paper_action == "export":
        study.export_paper(args.paper_id, args.destination)
        print("Saved a new file at", args.destination)
        return None
    entry = index.by_id.get(args.topic)
    if entry is None:
        raise ValueError("Unknown topic or implementation ID.")
    topic_id = entry["topic_id"]
    if args.paper_action == "list":
        return study.papers(topic_id)
    return {
        "paper_id": study.save_paper(
            topic_id,
            notebook=args.notebook,
            file=args.file,
            original_id=getattr(args, "original_id", None),
            error_note=getattr(args, "error", None),
        )
    }


def run(args: argparse.Namespace, index: ExerciseIndex):
    study = DailyStudy(args.db)
    actions = {
        "daily": lambda: _route(study, index),
        "warmup": lambda: _take_warmup(study, args.reveal),
        "check": lambda: _take_check(args, study),
        "feedback": lambda: study.feedback(args.item, worked=args.worked),
        "paper": lambda: _paper(args, study, index),
        "plan": lambda: study.plan(args.course),
    }
    return actions[args.action]()
