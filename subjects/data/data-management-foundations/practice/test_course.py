"""Exercise the new learner entry point for every local chapter on a clean checkout."""
import json
from contextlib import closing, redirect_stdout
from io import StringIO
from pathlib import Path
import sqlite3
import unittest

import lab

ROOT = Path(__file__).resolve().parents[1]


class SectionContracts(unittest.TestCase):
    def test_authored_starters_and_fresh_fixture(self):
        cases = tuple(ROOT.glob("[0-9][0-9]-*/*/sql/contract.json"))
        self.assertTrue(cases)
        for case in cases:
            with self.subTest(section=case.parents[1].name):
                self.assertTrue((case.parents[1] / "README.md").is_file())
                spec = json.loads(case.read_text(encoding="utf-8"))
                starter = case.with_name("starter.sql").read_text(encoding="utf-8")
                with closing(sqlite3.connect(":memory:")) as db, redirect_stdout(StringIO()):
                    lab.seed(db)
                    self.assertEqual(db.execute("PRAGMA foreign_keys").fetchone(), (1,))
                    self.assertEqual(db.execute("SELECT count(*) FROM reading").fetchone(), (4,))
                    self.assertEqual(lab.check(db, spec, starter), 2)
                    self.assertEqual(lab.check(db, spec, "SELECT -9999999"), 1)


    def test_matching_baseline_can_fail_a_new_observation(self):
        spec = {"rows": [[3]], "feedback": "Check the initial count.",
                "probe": {"prepare": ["INSERT INTO station VALUES (4, 'Pine', NULL)"],
                          "rows": [[4]], "feedback": "Count the changed input."}}
        for query, result in (("SELECT 3", 1), ("SELECT count(*) FROM station", 0)):
            with self.subTest(query=query), closing(sqlite3.connect(":memory:")) as db:
                lab.seed(db)
                with redirect_stdout(StringIO()):
                    self.assertEqual(lab.check(db, spec, query), result)
