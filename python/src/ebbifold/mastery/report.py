"""Mastery reporting — demonstrated mastery from independent evidence only.

A subject is "demonstrated" only when the learner's own independent work
shows it: an independent implementation, a successful delayed recall, or an
explicitly recorded mastery demonstration. Views and assisted practice are
reported as engagement, never as mastery. Assisted events cannot promote a
subject no matter how many accumulate.
"""
from __future__ import annotations

from collections import defaultdict

from .events import INDEPENDENT_EVIDENCE


def mastery_report(events: list[dict]) -> dict:
    """Summarize evidence per subject reference."""
    by_subject: dict[str, list] = defaultdict(list)
    for event in events:
        by_subject[event["subject_ref"]].append(event)
    subjects = {}
    for ref, items in by_subject.items():
        def counts_as_evidence(event) -> bool:
            if event["event_type"] == "delayed_recall":
                # Only a successful recall is evidence — failures and
                # success-less records never demonstrate mastery.
                return event["details"].get("success") is True
            return event["details"].get("success", True) is True

        independent = [
            e for e in items
            if e["event_type"] in INDEPENDENT_EVIDENCE
            and counts_as_evidence(e)
        ]
        engagement = [e for e in items if e["event_type"] not in INDEPENDENT_EVIDENCE]
        subjects[ref] = {
            "demonstrated": bool(independent),
            "independent_evidence": len(independent),
            "engagement_events": len(engagement),
            "evidence_types": sorted({e["event_type"] for e in independent}),
        }
    return {
        "subjects": subjects,
        "demonstrated_count": sum(1 for s in subjects.values() if s["demonstrated"]),
        "note": "demonstrated mastery reflects independent evidence only; engagement is reported separately",
    }


def delay_bucket(delay: float) -> str:
    for limit, label in ((1, "0-1"), (3, "1-3"), (7, "3-7"), (30, "7-30")):
        if delay <= limit:
            return label
    return "30+"


def retention_curve(events: list[dict]) -> list[dict]:
    """Recall success rate by delay bucket, for retention evaluation (#45).

    delayed_recall events carry details.delay_days and details.success.
    Buckets: 0-1, 1-3, 3-7, 7-30, 30+ days.
    """
    buckets: dict[str, list] = {"0-1": [], "1-3": [], "3-7": [], "7-30": [], "30+": []}
    for event in events:
        if event["event_type"] != "delayed_recall":
            continue
        delay = event["details"].get("delay_days")
        success = event["details"].get("success") is True
        if delay is None:
            continue
        bucket = delay_bucket(delay)
        buckets[bucket].append(success)
    return [
        {
            "bucket": bucket,
            "attempts": len(results),
            "success_rate": (sum(results) / len(results)) if results else None,
        }
        for bucket, results in buckets.items()
    ]


def main(argv=None) -> int:
    """CLI: print the mastery report or retention curve from the event ledger."""
    import argparse
    import json as jsonlib

    from .events import EventStore, default_store_path

    parser = argparse.ArgumentParser(description="mastery evidence report (read-only)")
    parser.add_argument("--retention", action="store_true", help="show the recall-by-delay curve instead")
    parser.add_argument("--db", default=str(default_store_path()))
    args = parser.parse_args(argv)
    import os

    if not os.path.exists(args.db):
        parser.error(f"no event ledger at {args.db} — record events with python -m ebbifold.mastery.record first")
    store = EventStore(args.db)
    try:
        events = store.events()
    finally:
        store.close()
    report = retention_curve(events) if args.retention else mastery_report(events)
    print(jsonlib.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    import sys

    sys.exit(main())
