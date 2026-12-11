"""Probe the three SQLite metadata observations without completing a learner's starter."""
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import unittest

COURSE = Path(__file__).resolve().parents[1]


def observation(section, setup, *, changed=False):
    contract = next(COURSE.glob(f"[0-9][0-9]-*/{section}-*/sql/contract.json"))
    specification = json.loads(contract.read_text(encoding="utf-8"))
    with closing(sqlite3.connect(":memory:")) as database:
        database.executescript(setup)
        if changed:
            specification = specification["probe"]
            for statement in specification["prepare"]:
                database.execute(statement)
        return sorted(database.execute(specification["observe"]).fetchall())


class IdentityObservations(unittest.TestCase):
    def test_identifier_spelling_does_not_change_a_primary_key(self):
        schema = "CREATE TABLE tray(ID INTEGER {},label); INSERT INTO tray DEFAULT VALUES"
        self.assertEqual(observation("2.7", schema.format("PRIMARY KEY")), [(1, None)])
        self.assertEqual(observation("2.7", schema.format("UNIQUE")), [])

    def test_composite_identity_is_distinct_from_pair_uniqueness(self):
        schema = "CREATE TABLE allocation(STATION_ID,SLOT,{}(SLOT,STATION_ID))"
        self.assertEqual(observation("2.18", schema.format("PRIMARY KEY")), [("slot",), ("station_id",)])
        self.assertEqual(observation("2.18", schema.format("UNIQUE")), [])

    def test_only_stored_orphans_break_the_subtype_identity(self):
        schema = "CREATE TABLE station(id); INSERT INTO station VALUES(1); CREATE TABLE chilled(id {},target)"
        for identity, orphans in (("INTEGER PRIMARY KEY", 0), ("INT NOT NULL", 0), ("INT", 1)):
            with self.subTest(identity=identity):
                self.assertEqual(observation("4.8", schema.format(identity), changed=True), [(orphans,)])
