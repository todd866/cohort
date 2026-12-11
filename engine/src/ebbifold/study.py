"""Find a learner workspace or inspect private attempt history by stable ID."""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path

from ebbifold.review import daily_cli
from ebbifold.review.history import lab_history, review_history
from ebbifold.review.store import default_store_path
from ebbifold.workspaces import ExerciseIndex


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    exercise = commands.add_parser(
        "exercise", help="find a starter and its focused check"
    )
    exercise.add_argument("exercise_id")
    history = commands.add_parser("history", help="read private review or lab attempts")
    source = history.add_mutually_exclusive_group()
    source.add_argument("--db", type=Path, default=default_store_path())
    source.add_argument(
        "--attempt-file", type=Path, help="existing local lab attempt JSON"
    )
    daily_cli.add_commands(commands)
    return parser


def _exercise(exercise_id: str, index: ExerciseIndex) -> dict:
    try:
        return index.by_id[exercise_id]
    except KeyError as error:
        raise ValueError(f"unknown exercise {exercise_id}") from error


def _dispatch(args: argparse.Namespace, index: ExerciseIndex):
    if args.action == "exercise":
        return _exercise(args.exercise_id, index)
    if args.action == "history":
        return lab_history(args.attempt_file, index) if args.attempt_file else review_history(args.db, index)
    return daily_cli.run(args, index)


def main(argv: list[str] | None = None) -> int:
    parser = _parser()
    args = parser.parse_args(argv)
    try:
        result = _dispatch(args, ExerciseIndex())
    except (EOFError, KeyboardInterrupt):
        print("Session interrupted. Any open check can be resumed.")
        return 130
    except (OSError, ValueError, TypeError, sqlite3.Error) as error:
        parser.exit(2, f"{error}\n")
    if result is not None:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    # Redirected Windows terminals can default to a legacy code page without math symbols.
    if not sys.stdout.isatty() and not os.environ.get("PYTHONIOENCODING"):
        sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
