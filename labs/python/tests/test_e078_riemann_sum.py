import ast
import importlib.util
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
STARTER_PATH = (
    LAB_ROOT
    / "exercises/calculus/ii/chapter-02/section-2.1/riemann-sums/starter.py"
)


def _load_starter():
    """Load the learner starter by path.

    The exercise tree uses readable dashed directories (chapter-02,
    section-2.1), which are not importable module names; exercises are
    loaded from their file location instead.
    """
    spec = importlib.util.spec_from_file_location("riemann_sums_starter", STARTER_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


starter = _load_starter()


class LearnerImplementationTests(unittest.TestCase):
    def test_starter_does_not_import_reference_solution(self):
        source = STARTER_PATH.read_text()
        tree = ast.parse(source)
        imported_modules = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imported_modules.extend(alias.name for alias in node.names)
            elif isinstance(node, ast.ImportFrom):
                imported_modules.extend(
                    ".".join(part for part in (node.module, alias.name) if part)
                    for alias in node.names
                )
        self.assertFalse(
            any(
                "solutions" in module.split(".")
                for module in imported_modules
            )
        )

    def run_learner(self, function, *args):
        try:
            return function(*args)
        except NotImplementedError:
            self.skipTest("implement this function in starter.py")

    def test_sigma_sum(self):
        self.assertEqual(self.run_learner(starter.sigma_sum, [1, 2, 3]), 6)
        self.assertEqual(self.run_learner(starter.sigma_sum, []), 0)

    def test_function_evaluation(self):
        self.assertEqual(
            self.run_learner(starter.evaluate_function, lambda x: x**2, 3), 9
        )

    def test_partition_width_and_nonzero_start(self):
        self.assertEqual(self.run_learner(starter.partition_width, 2, 8, 3), 2)
        self.assertEqual(
            self.run_learner(starter.partition_points, 2, 8, 3),
            (2, 4, 6, 8),
        )

    def test_left_right_and_midpoint_samples(self):
        self.assertEqual(
            self.run_learner(starter.sample_point, (2, 8), 3, 0, "left"), 2
        )
        self.assertEqual(
            self.run_learner(starter.sample_point, (2, 8), 3, 1, "left"), 4
        )
        self.assertEqual(
            self.run_learner(starter.sample_point, (2, 8), 3, 1, "right"), 6
        )
        self.assertEqual(
            self.run_learner(starter.sample_point, (2, 8), 3, 1, "midpoint"), 5
        )
        self.assertEqual(
            self.run_learner(starter.sample_point, (2, 8), 3, 2, "right"), 8
        )

    def test_rectangle_area(self):
        self.assertEqual(
            self.run_learner(starter.rectangle_area, lambda x: 2, 2, 4, 3), 4
        )

    def test_constant_function(self):
        for method in ("left", "right", "midpoint"):
            with self.subTest(method=method):
                result = self.run_learner(
                    starter.riemann_sum, lambda x: 3, (2, 6), 4, method
                )
                self.assertEqual(result, 12)

    def test_increasing_and_decreasing_functions(self):
        self.assertEqual(
            self.run_learner(starter.riemann_sum, lambda x: x, (1, 5), 4, "left"),
            10,
        )
        self.assertEqual(
            self.run_learner(starter.riemann_sum, lambda x: x, (1, 5), 4, "right"),
            14,
        )
        self.assertEqual(
            self.run_learner(
                starter.riemann_sum, lambda x: 5 - x, (1, 5), 4, "midpoint"
            ),
            8,
        )

    def test_known_midpoint_value(self):
        self.assertEqual(
            self.run_learner(
                starter.riemann_sum, lambda x: x**2, (0, 2), 2, "midpoint"
            ),
            2.5,
        )

    def test_nonpositive_partition_count_is_rejected(self):
        for n in (0, -1):
            with self.subTest(n=n):
                try:
                    with self.assertRaises(ValueError):
                        starter.partition_width(1, 3, n)
                except NotImplementedError:
                    self.skipTest("implement partition_width in starter.py")

    def test_invalid_sample_selector_is_rejected(self):
        try:
            with self.assertRaises(ValueError):
                starter.sample_point((0, 2), 2, 0, "center")
        except NotImplementedError:
            self.skipTest("implement sample_point in starter.py")

    def test_out_of_range_sample_index_is_rejected(self):
        try:
            with self.assertRaises(IndexError):
                starter.sample_point((0, 2), 2, 2, "left")
        except NotImplementedError:
            self.skipTest("implement sample_point in starter.py")

    def test_invalid_partition_count_type_is_rejected(self):
        try:
            with self.assertRaises(ValueError):
                starter.partition_width(0, 2, 2.5)
        except NotImplementedError:
            self.skipTest("implement partition_width in starter.py")


if __name__ == "__main__":
    unittest.main()
