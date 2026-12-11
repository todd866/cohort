"""Check one observation from an E077 design notebook using the topic's original fixture."""

import argparse
from datetime import datetime, timezone
from fractions import Fraction
import json
from pathlib import Path
from uuid import uuid4


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--variation", action="store_true", help="open the delayed fixture")
    args = parser.parse_args()
    topic = Path.cwd()
    case = "variation" if args.variation else "practice"
    with (topic / "checks" / f"{case}.json").open(encoding="utf-8") as source:
        fixture = json.load(source)
    print(fixture["prompt"])
    raw = input("Your observation (a number or fraction): ").strip()
    try:
        answer = Fraction(raw)
    except (ValueError, ZeroDivisionError):
        raise SystemExit("Enter a number such as 3 or a fraction such as 2/3. Run the check again.")
    explanation = input("Which observations justify it, and what would you do next? ").strip()
    assistance = input("What help did you use? Enter 'none' for an unaided attempt: ").strip()
    if not explanation or not assistance:
        raise SystemExit("Record your reasoning and help used before comparing the observation.")

    # Each submission gets its own local file, including retries and mistaken predictions.
    notes = topic / ".attempts"
    notes.mkdir(exist_ok=True)
    now = datetime.now(timezone.utc)
    record = notes / f"{now:%Y%m%dT%H%M%S}-{uuid4().hex}.json"
    correct = answer == Fraction(fixture["expected"])
    with record.open("x", encoding="utf-8") as output:
        json.dump({"date": now.isoformat(), "topic": topic.name, "case": case,
                   "answer": raw, "reason": explanation, "assistance": assistance,
                   "observation_matches": correct}, output, indent=2)
    print("Saved your local notebook entry in .attempts/.")
    print(fixture["matched"] if correct else fixture["retry"])


if __name__ == "__main__":
    try:
        main()
    except EOFError:
        raise SystemExit("Input ended before the notebook entry was complete. Run the check again.") from None
