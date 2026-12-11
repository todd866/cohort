"""Create an in-memory teaching dataset from small public facts or original inputs."""
import argparse
import csv
import json
import sqlite3
from contextlib import closing
from pathlib import Path

HERE = Path(__file__).resolve().parent


def make_repairs(connection):
    path = HERE / "factory-sql/01-repair-counts/sql/status.csv"
    connection.execute("CREATE TABLE candidate(source_line INTEGER PRIMARY KEY, outcome TEXT, replay TEXT)")
    with path.open(encoding="utf-8", newline="") as stream:
        connection.executemany("INSERT INTO candidate VALUES (?,?,?)", ((row["source_line"], row["outcome"], row["replay"]) for row in csv.DictReader(stream)))


def make_episodes(connection):
    connection.executescript("""
        CREATE TABLE episode(id INTEGER PRIMARY KEY, title TEXT NOT NULL);
        CREATE TABLE step(episode_id INTEGER REFERENCES episode, position INTEGER,
                          action TEXT NOT NULL, PRIMARY KEY(episode_id,position));
        INSERT INTO episode VALUES (1,'Rename a display label'),(2,'Check a date'),(3,'Pending review');
        INSERT INTO step VALUES (1,1,'Read'),(1,2,'Edit'),(1,3,'Verify'),(2,1,'Inspect');
    """)


def make_ingest(connection):
    path = HERE / "factory-sql/03-staging/sql/readings.csv"
    connection.executescript("""
        CREATE TABLE staging(line INTEGER PRIMARY KEY, sensor TEXT NOT NULL, reading INTEGER);
        CREATE TABLE accepted(sensor TEXT PRIMARY KEY, reading INTEGER NOT NULL);
    """)
    with path.open(encoding="utf-8", newline="") as stream:
        # Resolve fields by their headers. Position 0 is deliberately the measurement.
        for line, row in enumerate(csv.DictReader(stream), start=2):
            value = int(row["reading"]) if row["reading"] else None
            connection.execute("INSERT INTO staging VALUES (?,?,?)", (line, row["sensor"], value))


def make_sample_telemetry(connection):
    make_telemetry(connection, [
        ("paper-a", 0, 75000, None), ("paper-a", 50, 80000, 25.0),
        ("paper-b", 0, 60000, None), ("paper-b", 50, 64000, None),
    ])


def make_telemetry(connection, samples):
    connection.executescript("""
        CREATE TABLE session(label TEXT PRIMARY KEY);
        CREATE TABLE observation(id INTEGER PRIMARY KEY, session_label TEXT REFERENCES session,
                                 timestamp_ms INTEGER, gpu_mw INTEGER, cpu_w REAL);
    """)
    labels = dict.fromkeys(row[0] for row in samples)
    connection.executemany("INSERT INTO session VALUES (?)", ((key,) for key in labels))
    connection.executemany(
        "INSERT INTO observation(session_label,timestamp_ms,gpu_mw,cpu_w) VALUES (?,?,?,?)", samples
    )


def build(kind, connection):
    fixtures = {
        "repairs": make_repairs,
        "episodes": make_episodes,
        "ingest": make_ingest,
        "telemetry": make_sample_telemetry,
    }
    if kind not in fixtures:
        raise ValueError(f"Unknown exercise fixture: {kind}")
    connection.execute("PRAGMA foreign_keys=ON")
    fixtures[kind](connection)


def preview(database, queries):
    for query in queries:
        for row in database.execute(query):
            print(*row, sep=" | ")
    return 0


def check(database, spec, answer):
    if not any(line.partition("--")[0].strip() for line in answer.splitlines()):
        print("Unfinished. Record your prediction, then write starter.sql.")
        return 2
    try:
        if spec.get("observe"):
            database.executescript(answer)
            output = database.execute(spec["observe"])
        else:
            output = database.execute(answer)
        rows = sorted((list(row) for row in output), key=repr)
    except sqlite3.Error as error:
        print(error, spec["hint"])
        return 1
    if rows != sorted(spec["expected"], key=repr):
        print("Observed", rows, spec["hint"])
        return 1
    print("Focused check passed. Explain one changed input in your own words.")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["preview", "check"])
    args = parser.parse_args()
    spec = json.loads(Path("contract.json").read_text(encoding="utf-8"))
    with closing(sqlite3.connect(":memory:")) as database:
        build(spec["fixture"], database)
        if args.action == "preview":
            return preview(database, spec["preview"])
        answer = Path("starter.sql").read_text(encoding="utf-8")
        return check(database, spec, answer)


if __name__ == "__main__":
    raise SystemExit(main())
