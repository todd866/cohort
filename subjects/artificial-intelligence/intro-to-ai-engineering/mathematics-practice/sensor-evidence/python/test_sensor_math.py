import unittest

from starter import flagged_fraction, row_scores, shared_channels, trigger


class SensorMathTests(unittest.TestCase):
    def check(self, function, *args):
        try:
            return function(*args)
        except NotImplementedError:
            self.skipTest(f"implement {function.__name__} in starter.py")

    def test_shared_and_empty(self):
        self.assertEqual(self.check(shared_channels, {"uv", "ir"}, {"ir", "blue"}), {"ir"})
        self.assertEqual(self.check(shared_channels, {"uv"}, set()), set())

    def test_rows_preserve_coordinate_order(self):
        self.assertEqual(self.check(row_scores, [[1, 4], [3, 0]], [2, 1]), [6, 6])
        self.assertEqual(self.check(row_scores, [[1, 4], [3, 0]], [1, 2]), [9, 3])
        self.assertEqual(self.check(row_scores, [], [1, 2]), [])

    def test_mismatched_dimensions(self):
        with self.assertRaises(ValueError):
            self.check(row_scores, [[1]], [2, 4])

    def test_unknown_has_no_vote(self):
        self.assertAlmostEqual(self.check(flagged_fraction, [True, False, None]), 0.5)
        self.assertIsNone(self.check(flagged_fraction, [None]))
        self.assertIsNone(self.check(flagged_fraction, []))

    def test_decision_boundary_and_review(self):
        self.assertIs(self.check(trigger, 4, 4, True), True)
        self.assertIs(self.check(trigger, 5, 4, False), False)
        self.assertIs(self.check(trigger, 3, 4, True), False)
