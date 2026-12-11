"""Run one learner-owned SQL lab from its language directory using Python 3.12+."""
import argparse
import json
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

SCHEMA = Path(__file__).with_name("schema.sql")


def seed(connection):
    connection.executescript(SCHEMA.read_text(encoding="utf-8"))


def check(connection, spec, answer):
    status = check_case(connection, spec, answer)
    if status or "probe" not in spec:
        return status
    # The first result used the familiar four-row fixture. Change only the
    # specified input before asking if the same answer still meets its contract.
    probe = spec["probe"]
    print("Checking a second observation from a changed fixture.")
    try:
        for statement in probe["prepare"]:
            connection.execute(statement)
    except sqlite3.Error as error:
        print(error, probe["feedback"])
        return 1
    query = probe.get("observe", answer)
    return check_case(connection, {"rows": probe["rows"], "feedback": probe["feedback"]}, query)


def query_plan(connection, query):
    return " / ".join(row[3] for row in connection.execute("EXPLAIN QUERY PLAN " + query))


def verify_rows(connection, spec, answer):
    if spec.get("query", True):
        cursor = connection.execute(answer)
    else:
        connection.executescript(answer)
        cursor = connection.execute(spec["observe"])
    observed = [list(row) for row in cursor]
    expected = spec["rows"]
    if not spec.get("ordered"):
        observed, expected = sorted(observed, key=repr), sorted(expected, key=repr)
    if observed != expected:
        raise ValueError(f"Observed rows: {observed}")


def verify_constraints(connection, spec):
    for invalid in spec.get("reject", []):
        try:
            connection.execute(invalid)
        except sqlite3.IntegrityError:
            continue
        raise ValueError("An invalid row was accepted.")


def verify_index(connection, query, before):
    after = query_plan(connection, query)
    print("Before:", before, "\nAfter:", after)
    if after == before or "by_volts" not in after:
        raise ValueError("The lookup still lacks the intended voltage index.")


def check_case(connection, spec, answer):
    if not any(line.partition("--")[0].strip() for line in answer.splitlines()):
        print("Unfinished. Write the task in starter.sql, then run check again.")
        return 2
    try:
        query = spec.get("plan")
        before = query_plan(connection, query) if query else None
        verify_rows(connection, spec, answer)
        if query:
            verify_index(connection, query, before)
        verify_constraints(connection, spec)
    except (sqlite3.Error, ValueError) as error:
        print(error, spec["feedback"])
        return 1
    print("Focused check passed. Explain why the result follows from the rows and constraints.")
    return 0


def reset():
    target = Path(".attempts/practice.sqlite3")
    target.parent.mkdir(exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as scratch:
        temp = Path(scratch.name)
    try:
        with closing(sqlite3.connect(temp)) as destination:
            seed(destination)
        temp.replace(target)
    finally:
        temp.unlink(missing_ok=True)
    print(target)
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["reset", "fixture", "check"])
    args = parser.parse_args()
    if args.command == "reset":
        return reset()
    with closing(sqlite3.connect(":memory:")) as db:
        seed(db)
        spec = json.loads(Path("contract.json").read_text(encoding="utf-8"))
        if args.command == "fixture":
            counts = db.execute("SELECT (SELECT count(*) FROM station), (SELECT count(*) FROM reading)").fetchone()
            if counts != (3, 4):
                raise ValueError(f"Unexpected station and reading counts: {counts}")
            print("3 stations, 4 readings. Fixture ready. Learner work remains open.")
            return 0
        return check(db, spec, Path("starter.sql").read_text(encoding="utf-8"))


if __name__ == "__main__":
    raise SystemExit(main())
