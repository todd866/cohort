"""Learner-facing CLI for recording learning events — the production write path.

You record your own evidence here: completing an independent implementation,
finishing a delayed-recall check, viewing material, or a mastery demonstration.
The honesty boundary is deliberate (docs/policy/human-learning-boundary.md):
only you know what you did unassisted, and false records only inflate your own
mastery report — the tool never judges, it just keeps the ledger.

Usage (from engine/):

    uv run python -m ebbifold.mastery.record independent_implementation section:4.5 \
        --notes "trapezoid rule implemented and tested without hints"

    uv run python -m ebbifold.mastery.record delayed_recall section:2.1 \
        --delay-days 3 --success

    uv run python -m ebbifold.mastery.report            # evidence summary
    uv run python -m ebbifold.mastery.report --retention  # recall by delay bucket
"""
from __future__ import annotations

import argparse
import json
import sys

from .events import EVENT_TYPES, EventStore, default_store_path


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="record a learning event (your own evidence ledger)")
    parser.add_argument("event_type", choices=EVENT_TYPES)
    parser.add_argument("subject_ref", help="canonical reference, e.g. section:4.5 or competency:riemann-sums")
    parser.add_argument("--delay-days", type=float, default=None, help="required for delayed_recall")
    parser.add_argument("--success", action="store_true", help="recall succeeded (delayed_recall)")
    parser.add_argument("--failure", action="store_true", help="recall failed (delayed_recall)")
    parser.add_argument("--notes", default=None, help="free-text note stored with the event")
    parser.add_argument("--db", default=str(default_store_path()))
    args = parser.parse_args(argv)

    details = {}
    if args.notes:
        details["notes"] = args.notes
    if args.event_type == "delayed_recall":
        if args.delay_days is None or not 0 <= args.delay_days < float("inf"):
            parser.error("delayed_recall requires a finite, non-negative --delay-days")
        if args.success == args.failure:
            parser.error("delayed_recall requires exactly one of --success / --failure")
        details["delay_days"] = args.delay_days
        details["success"] = args.success
    elif args.success or args.failure or args.delay_days is not None:
        parser.error("--success, --failure, and --delay-days only apply to delayed_recall")

    store = EventStore(args.db)
    try:
        store.record(args.event_type, args.subject_ref, details)
    finally:
        store.close()
    print(f"recorded {args.event_type} for {args.subject_ref}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
