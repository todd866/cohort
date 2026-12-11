"""Find a learner workspace or inspect private attempt history by stable ID."""

from __future__ import annotations

import argparse
import json
import sqlite3
from pathlib import Path

from ebbifold.review.history import lab_history, review_history
from ebbifold.review.store import default_store_path
from ebbifold.workspaces import ExerciseIndex


def main(argv: list[str] | None = None) -> int:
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
    args = parser.parse_args(argv)
    try:
        index = ExerciseIndex()
        if args.action == "exercise":
            if args.exercise_id not in index.by_id:
                parser.error(f"unknown exercise {args.exercise_id}")
            result = index.by_id[args.exercise_id]
        elif args.attempt_file is not None:
            result = lab_history(args.attempt_file, index)
        else:
            result = review_history(args.db, index)
    except (OSError, ValueError, TypeError, sqlite3.Error) as error:
        parser.exit(2, f"{error}\n")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
