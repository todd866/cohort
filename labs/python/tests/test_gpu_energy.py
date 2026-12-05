"""Deterministic contract tests for the GPU-energy lab."""
import importlib.util
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
PROJECT = LAB_ROOT / "projects" / "gpu_energy"


def _load(name):
    spec = importlib.util.spec_from_file_location(name, PROJECT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


starter = _load("starter")
io = _load("io")


class LearnerIntegrationTests(unittest.TestCase):
    def run_learner(self, function, *args):
        try:
            return function(*args)
        except NotImplementedError:
            self.skipTest("implement this function in starter.py")

    def test_trapezoid_constant(self):
        result = self.run_learner(starter.trapezoid_integral, [0.0, 1.0, 2.0], [5.0, 5.0, 5.0])
        self.assertAlmostEqual(result, 10.0, places=12)

    def test_trapezoid_linear_is_exact(self):
        # integral of y = 10x from 0 to 2 is exactly 20; trapezoids are exact on lines
        result = self.run_learner(starter.trapezoid_integral, [0.0, 1.0, 2.0], [0.0, 10.0, 20.0])
        self.assertAlmostEqual(result, 20.0, places=12)

    def test_trapezoid_irregular_spacing(self):
        # same line, nonuniform samples — still exact
        result = self.run_learner(
            starter.trapezoid_integral, [0.0, 0.5, 2.0], [0.0, 5.0, 20.0]
        )
        self.assertAlmostEqual(result, 20.0, places=12)

    def test_energy_units(self):
        # 100 W for exactly one hour = 360000 J = 100 Wh
        times = [0.0, 1800.0, 3600.0]
        powers = [100.0, 100.0, 100.0]
        self.assertAlmostEqual(
            self.run_learner(starter.energy_joules, times, powers), 360000.0, places=6
        )
        self.assertAlmostEqual(
            self.run_learner(starter.energy_watt_hours, times, powers), 100.0, places=9
        )
        self.assertAlmostEqual(
            self.run_learner(starter.mean_power_w, times, powers), 100.0, places=9
        )

    def test_fixture_energy_hand_computed(self):
        times, powers = io.load_csv_trace(PROJECT / "fixtures" / "synthetic_session.csv")
        # step-shaped bursts: 210 W for t in [120, 240), 260 W for [360, 480),
        # 45 W elsewhere over [0, 600]. The trapezoid edge errors in this
        # symmetric fixture cancel (and left/right Riemann sums agree at the
        # endpoints), so this pins the total energy — the linear-function
        # tests above are what pin the trapezoid method specifically.
        expected_j = (
            45.0 * 120 + 210.0 * 120 + 45.0 * 120 + 260.0 * 120 + 45.0 * 120
        )
        self.assertAlmostEqual(
            self.run_learner(starter.energy_joules, times, powers), expected_j, places=6
        )

    def test_session_summary(self):
        session = io.load_csv_trace(PROJECT / "fixtures" / "synthetic_session.csv")
        summary = self.run_learner(starter.per_session_summary, [session, session])
        self.assertEqual(summary["count"], 2)
        self.assertAlmostEqual(summary["mean_wh"] * 2, summary["total_wh"], places=9)


class PlumbingTests(unittest.TestCase):
    """The agent-maintained io module must itself be correct."""

    def test_fixture_loads_and_validates(self):
        times, powers = io.load_csv_trace(PROJECT / "fixtures" / "synthetic_session.csv")
        self.assertEqual(len(times), 61)
        self.assertEqual(times[0], 0.0)
        self.assertTrue(all(p >= 0 for p in powers))

    def test_non_monotonic_timestamps_rejected(self):
        with self.assertRaises(ValueError):
            io.validate_timestamps([0.0, 1.0, 1.0])
        with self.assertRaises(ValueError):
            io.validate_timestamps([0.0, -1.0])

    def test_negative_power_rejected(self):
        with self.assertRaises(ValueError):
            io.validate_power([10.0, -1.0])

    def test_export_round_trip(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "trace.csv"
            io.export_trace_csv([0.0, 1.0], [50.0, 60.0], out)
            times, powers = io.load_csv_trace(out)
            self.assertEqual(times, [0.0, 1.0])
            self.assertEqual(powers, [50.0, 60.0])


if __name__ == "__main__":
    unittest.main()
