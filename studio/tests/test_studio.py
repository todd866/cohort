"""Unit tests for the studio's non-rendered machinery: trace importers,
manifests, and scene importability. Rendering itself is verified separately
(see README — render smoke test)."""
import json
import sys
import unittest
from pathlib import Path

STUDIO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(STUDIO))

from ebbifold_studio import manifest as mf  # noqa: E402
from ebbifold_studio import traces  # noqa: E402


class TraceTests(unittest.TestCase):
    def test_power_trace_round_trip(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "t.csv"
            path.write_text("time_s,power_w\n0.0,45.0\n10.0,210.0\n", encoding="utf-8")
            times, powers = traces.load_power_trace(path)
            self.assertEqual(times, [0.0, 10.0])
            self.assertEqual(powers, [45.0, 210.0])

    def test_power_trace_rejects_bad_header(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "t.csv"
            path.write_text("t,p\n0,1\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                traces.load_power_trace(path)

    def test_bankroll_json_and_csv(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            jpath = Path(tmp) / "w.json"
            jpath.write_text(json.dumps([100.0, 105.0, 95.0]), encoding="utf-8")
            self.assertEqual(traces.load_bankroll_series(jpath), [100.0, 105.0, 95.0])
            cpath = Path(tmp) / "w.csv"
            cpath.write_text("round,bankroll\n0,100\n1,105\n", encoding="utf-8")
            self.assertEqual(traces.load_bankroll_series(cpath), [100.0, 105.0])

    def test_spike_train_validation(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "s.json"
            path.write_text(json.dumps({
                "times": [0.0, 1.0], "voltages": [-65.0, -50.0], "spike_times": [1.0]
            }), encoding="utf-8")
            data = traces.load_spike_train(path)
            self.assertEqual(data["spike_times"], [1.0])
            bad = Path(tmp) / "bad.json"
            bad.write_text(json.dumps({"times": [0.0]}), encoding="utf-8")
            with self.assertRaises(ValueError):
                traces.load_spike_train(bad)


class ManifestTests(unittest.TestCase):
    def test_manifest_lifecycle(self):
        import tempfile
        entry = mf.new_manifest(
            "ebbifold_studio.scenes.demo_riemann", "DemoRiemann", "low",
            ["fixtures/synthetic_session.csv"], "renders/DemoRiemann.mp4",
        )
        mf.finalize(entry, "0.18.1")
        with tempfile.TemporaryDirectory() as tmp:
            path = mf.write_manifest(entry, tmp)
            validated = mf.validate_manifest(path)
            self.assertEqual(validated["scene_class"], "DemoRiemann")
            self.assertIsNotNone(validated["finished_at"])

    def test_unfinalized_manifest_rejected(self):
        import tempfile
        entry = mf.new_manifest("m", "S", "low", [], "out.mp4")
        with tempfile.TemporaryDirectory() as tmp:
            path = mf.write_manifest(entry, tmp)
            with self.assertRaises(ValueError):
                mf.validate_manifest(path)


class SceneImportTests(unittest.TestCase):
    def test_scenes_import_and_expose_scene_classes(self):
        from manim import Scene
        from ebbifold_studio.scenes import casino_house_edge, demo_random_walk, demo_riemann
        for module, cls in (
            (demo_riemann, "DemoRiemann"),
            (demo_random_walk, "DemoRandomWalk"),
            (casino_house_edge, "CasinoHouseEdge"),
        ):
            self.assertTrue(issubclass(getattr(module, cls), Scene))


if __name__ == "__main__":
    unittest.main()
