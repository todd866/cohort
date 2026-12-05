"""Deterministic harness for the SQL Riemann-sum variant.

Runs entirely on the Python standard library (sqlite3). Rebuilds the fixture
in memory from fixtures/schema.sql + fixtures/seed.sql, executes each learner
query, and compares against values cross-checked with the verified Python
reference implementation in labs/python/solutions/e078_riemann_sum.py.

Comment-only query files are learner stubs: the harness reports them as
skipped, exactly like unimplemented starters in the other workspaces.

Run from the exercise directory:  python tests/run_tests.py
"""
import sqlite3
import unittest
from pathlib import Path

EXERCISE = Path(__file__).resolve().parents[1]


def build_db():
    db = sqlite3.connect(":memory:")
    db.executescript((EXERCISE / "fixtures" / "schema.sql").read_text(encoding="utf-8"))
    db.executescript((EXERCISE / "fixtures" / "seed.sql").read_text(encoding="utf-8"))
    return db


def load_query(name):
    text = (EXERCISE / "queries" / name).read_text(encoding="utf-8")
    substantive = [
        line for line in text.splitlines()
        if line.strip() and not line.strip().startswith("--")
    ]
    return text, bool(substantive)


class SqlRiemannSumTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = build_db()

    def run_learner(self, name):
        text, implemented = load_query(name)
        if not implemented:
            self.skipTest(f"{name} is a learner-owned stub")
        return self.db.execute(text).fetchall()

    def test_partition_width(self):
        rows = self.run_learner("01_partition_width.sql")
        flat = [row[0] for row in rows]
        self.assertEqual(len(rows), 1, "expected exactly one row")
        self.assertAlmostEqual(flat[0], 2.0, places=9)

    def test_sample_coordinates(self):
        rows = self.run_learner("02_sample_coordinates.sql")
        coords = sorted(float(row[0]) for row in rows)
        self.assertEqual(coords, [2.0, 4.0, 6.0, 8.0])

    def test_rectangle_areas(self):
        # f(x) = x over [1, 5] with n = 4, left samples, width 1:
        # areas are the sample values themselves.
        rows = self.run_learner("03_rectangle_areas.sql")
        areas = sorted(float(row[0]) for row in rows)
        self.assertEqual(areas, [1.0, 2.0, 3.0, 4.0])

    def test_riemann_sum(self):
        rows = self.run_learner("04_riemann_sum.sql")
        result = {}
        for row in rows:
            key = str(row[0])
            self.assertNotIn(key, result, f"duplicate rule row: {key}")
            result[key] = float(row[1])
        self.assertEqual(set(result), {"left", "right", "midpoint"})
        self.assertAlmostEqual(result["left"], 10.0, places=9)
        self.assertAlmostEqual(result["right"], 14.0, places=9)
        self.assertAlmostEqual(result["midpoint"], 12.0, places=9)


if __name__ == "__main__":
    unittest.main(verbosity=2)
