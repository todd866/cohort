"""Deterministic contract tests for the neuromorphic mathematics lab."""
import importlib.util
import math
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
PROJECT = LAB_ROOT / "projects" / "neuromorphic"


def _load(name):
    spec = importlib.util.spec_from_file_location(name, PROJECT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


starter = _load("starter")


class NeuromorphicTests(unittest.TestCase):
    def run_learner(self, function, *args, **kwargs):
        try:
            return function(*args, **kwargs)
        except NotImplementedError:
            self.skipTest("implement this function in starter.py")

    def test_exponential_decay_values(self):
        self.assertAlmostEqual(
            self.run_learner(starter.exponential_decay, 10.0, 5.0, 0.0), 10.0, places=12
        )
        self.assertAlmostEqual(
            self.run_learner(starter.exponential_decay, 10.0, 5.0, 5.0),
            10.0 / math.e,
            places=12,
        )

    def test_euler_step(self):
        step = self.run_learner(starter.euler_step, lambda t, y: -y, 4.0, 0.0, 0.5)
        self.assertAlmostEqual(step, 4.0 + 0.5 * (-4.0), places=12)

    def test_membrane_update_moves_toward_equilibrium(self):
        # v at rest with input current must rise toward v_rest + R*I
        updated = self.run_learner(
            starter.lif_membrane_update, -65.0, -65.0, 10.0, 10.0, 1.5, 0.5
        )
        self.assertGreater(updated, -65.0)
        # exact Euler expectation: v + dt * (-(v - v_rest) + R*I) / tau
        expected = -65.0 + 0.5 * (0.0 + 15.0) / 10.0
        self.assertAlmostEqual(updated, expected, places=12)

    def test_threshold_crossings(self):
        times = [0.0, 1.0, 2.0, 3.0, 4.0, 5.0]
        voltages = [-65.0, -60.0, -55.0, -58.0, -50.0, -62.0]
        crossings = self.run_learner(starter.threshold_crossings, times, voltages, -55.0)
        self.assertEqual(crossings, [2.0, 4.0])

    def test_simulate_lif_contract_and_spikes(self):
        result = self.run_learner(
            starter.simulate_lif,
            -65.0,  # v_rest
            10.0,   # tau_m ms
            10.0,   # resistance Mohm
            2.0,    # current nA — strong drive
            -50.0,  # threshold
            -65.0,  # reset
            0.5,    # dt ms
            100.0,  # t_stop ms
        )
        self.assertEqual(set(result), {"times", "voltages", "spike_times"})
        self.assertEqual(len(result["times"]), len(result["voltages"]))
        # strong constant drive must produce repeated spikes, in order
        self.assertGreaterEqual(len(result["spike_times"]), 3)
        self.assertEqual(result["spike_times"], sorted(result["spike_times"]))
        # immediately after each spike the voltage is back at or below threshold
        for spike in result["spike_times"][:3]:
            index = min(
                range(len(result["times"])),
                key=lambda i, spike=spike: abs(result["times"][i] - spike),
            )
            following = result["voltages"][min(index + 1, len(result["voltages"]) - 1)]
            self.assertLessEqual(following, -50.0)

    def test_simulate_lif_subthreshold_no_spikes(self):
        result = self.run_learner(
            starter.simulate_lif, -65.0, 10.0, 10.0, 0.5, -50.0, -65.0, 0.5, 50.0
        )
        # equilibrium v_rest + R*I = -65 + 5 = -60 < -50: never reaches threshold
        self.assertEqual(result["spike_times"], [])


if __name__ == "__main__":
    unittest.main()
