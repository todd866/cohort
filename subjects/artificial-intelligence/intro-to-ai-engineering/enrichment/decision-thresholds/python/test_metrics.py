import csv
import unittest
from pathlib import Path

from starter import confusion, metrics


class ThresholdTests(unittest.TestCase):
    def setUp(self):
        with Path(__file__).with_name("observations.csv").open() as stream:
            self.rows = [(float(r["score"]), int(r["label"])) for r in csv.DictReader(stream)]

    def test_fixture(self):
        self.assertEqual(len(self.rows), 6)
        self.assertEqual(sum(label for _, label in self.rows), 4)

    def test_threshold_change(self):
        try:
            result = confusion(self.rows, 0.5)
        except NotImplementedError:
            self.skipTest("confusion is unfinished")
        self.assertEqual(result, (3, 1, 1, 1), "Revisit the row equal to the threshold.")
        self.assertEqual(confusion(self.rows, 0.7), (2, 0, 2, 2))

    def test_distinct_denominators(self):
        try:
            result = metrics((2, 2, 1, 3))
        except NotImplementedError:
            self.skipTest("metrics is unfinished")
        self.assertEqual(result, (0.5, 0.4), "Label the predicted and actual positive totals.")
        self.assertEqual(metrics((0, 0, 2, 1)), (None, 0))
        self.assertEqual(metrics((0, 0, 0, 0)), (None, None))
