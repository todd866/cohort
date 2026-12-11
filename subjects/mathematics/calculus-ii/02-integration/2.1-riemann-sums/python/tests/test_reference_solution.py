import sys
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LAB_ROOT))

from solutions import e078_riemann_sum as reference  # noqa: E402


class ReferenceSolutionTests(unittest.TestCase):
    def test_sigma_and_function_evaluation(self):
        self.assertEqual(reference.sigma_sum(value for value in (1, 2, 3)), 6)
        self.assertEqual(reference.sigma_sum([]), 0)
        self.assertEqual(reference.evaluate_function(lambda x: x**2, 3), 9)

    def test_partitioning_and_samples_from_nonzero_start(self):
        self.assertEqual(reference.partition_width(2, 8, 3), 2)
        self.assertEqual(reference.partition_points(2, 8, 3), (2, 4, 6, 8))
        self.assertEqual(reference.sample_point((2, 8), 3, 0, "left"), 2)
        self.assertEqual(reference.sample_point((2, 8), 3, 1, "left"), 4)
        self.assertEqual(reference.sample_point((2, 8), 3, 1, "right"), 6)
        self.assertEqual(reference.sample_point((2, 8), 3, 1, "midpoint"), 5)
        self.assertEqual(reference.sample_point((2, 8), 3, 2, "right"), 8)

    def test_rectangle_area(self):
        self.assertEqual(reference.rectangle_area(lambda x: 2, 2, 4, 3), 4)

    def test_constant_function_for_every_sample_rule(self):
        for method in ("left", "right", "midpoint"):
            with self.subTest(method=method):
                self.assertEqual(
                    reference.riemann_sum(lambda x: 3, (2, 6), 4, method), 12
                )

    def test_increasing_and_decreasing_functions(self):
        self.assertEqual(reference.riemann_sum(lambda x: x, (1, 5), 4, "left"), 10)
        self.assertEqual(reference.riemann_sum(lambda x: x, (1, 5), 4, "right"), 14)
        self.assertEqual(
            reference.riemann_sum(lambda x: 5 - x, (1, 5), 4, "midpoint"), 8
        )

    def test_known_midpoint_value(self):
        self.assertEqual(
            reference.riemann_sum(lambda x: x**2, (0, 2), 2, "midpoint"), 2.5
        )

    def test_large_midpoint_stays_finite(self):
        self.assertEqual(reference.sample_point((1e308, 1.1e308), 1, 0, "midpoint"), 1.05e308)

    def test_invalid_partition_counts(self):
        for n in (0, -1, 2.5, True):
            with self.subTest(n=n), self.assertRaises(ValueError):
                reference.partition_width(1, 3, n)

    def test_invalid_sample_selector_and_index(self):
        with self.assertRaises(ValueError):
            reference.sample_point((0, 2), 2, 0, "center")
        with self.assertRaises(IndexError):
            reference.sample_point((0, 2), 2, 2, "left")


if __name__ == "__main__":
    unittest.main()
