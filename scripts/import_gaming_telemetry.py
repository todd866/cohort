"""Project the first four rows of the pinned gaming telemetry shard."""

import argparse
import hashlib
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

SHARD_SHA = "fc49cc24f9aa26a967c554bd78bc8853364bd8ad72f0f8202282390527c87a2e"


def make_telemetry(connection, samples):
    connection.executescript("""
        CREATE TABLE session(label TEXT PRIMARY KEY);
        CREATE TABLE observation(id INTEGER PRIMARY KEY, session_label TEXT REFERENCES session,
                                 timestamp_ms INTEGER, gpu_mw INTEGER, cpu_w REAL);
    """)
    labels = dict.fromkeys(row[0] for row in samples)
    connection.executemany("INSERT INTO session VALUES (?)", ((key,) for key in labels))
    connection.executemany(
        "INSERT INTO observation(session_label,timestamp_ms,gpu_mw,cpu_w) VALUES (?,?,?,?)",
        samples,
    )


def save_measured(source, target):
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as scratch:
        temporary = Path(scratch.name)
    try:
        with closing(sqlite3.connect(temporary)) as destination:
            source.backup(destination)
        # Publish only a complete database and preserve any independently created target.
        target.hardlink_to(temporary)
    finally:
        temporary.unlink(missing_ok=True)


def import_measured(path, target):
    from pyarrow import parquet

    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    if digest != SHARD_SHA:
        raise ValueError("The input does not match the documented pinned shard.")
    columns = ["session_label", "timestamp_ms", "power_usage_mw", "cpu_package_power_w"]
    table = parquet.read_table(path, columns=columns).slice(0, 4)
    samples = [tuple(row[k] for k in columns) for row in table.to_pylist()]
    if target.exists():
        raise FileExistsError(
            "Choose a fresh practice folder to preserve your previous measured database."
        )
    with closing(sqlite3.connect(":memory:")) as src:
        src.execute("PRAGMA foreign_keys=ON")
        make_telemetry(src, samples)
        src.commit()
        save_measured(src, target)
    print(
        f"Imported {len(samples)} observations in {len({row[0] for row in samples})} session(s): {target}"
    )
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("shard", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    return import_measured(args.shard, args.output)


if __name__ == "__main__":
    raise SystemExit(main())
