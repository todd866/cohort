"""Export gating and mastery-evidence tests."""
import json
import tempfile
import unittest
from pathlib import Path

from ebbifold.exports.bundle import finalize_for_publish, stage_bundle, validate_render_manifest
from ebbifold.mastery.events import EventStore
from ebbifold.mastery.report import mastery_report, retention_curve


class MasteryTests(unittest.TestCase):
    def test_event_types_enforced(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = EventStore(Path(tmp) / "events.sqlite3")
            with self.assertRaises(ValueError):
                store.record("watched_video_casually", "competency:x")
            store.record("material_viewed", "competency:x")
            store.close()

    def test_assisted_practice_never_demonstrates_mastery(self):
        events = [
            {"event_type": "material_viewed", "subject_ref": "competency:a", "occurred_at": "t", "details": {}},
            {"event_type": "assisted_practice", "subject_ref": "competency:a", "occurred_at": "t", "details": {}},
            {"event_type": "assisted_practice", "subject_ref": "competency:a", "occurred_at": "t", "details": {}},
        ]
        report = mastery_report(events)
        self.assertFalse(report["subjects"]["competency:a"]["demonstrated"])
        self.assertEqual(report["demonstrated_count"], 0)

    def test_failed_recall_does_not_demonstrate(self):
        events = [
            {"event_type": "delayed_recall", "subject_ref": "competency:a", "occurred_at": "t",
             "details": {"delay_days": 3, "success": False}},
        ]
        report = mastery_report(events)
        self.assertFalse(report["subjects"]["competency:a"]["demonstrated"])

    def test_independent_implementation_demonstrates(self):
        events = [
            {"event_type": "assisted_practice", "subject_ref": "competency:a", "occurred_at": "t", "details": {}},
            {"event_type": "independent_implementation", "subject_ref": "competency:a", "occurred_at": "t", "details": {}},
        ]
        report = mastery_report(events)
        subject = report["subjects"]["competency:a"]
        self.assertTrue(subject["demonstrated"])
        self.assertEqual(subject["independent_evidence"], 1)
        self.assertEqual(subject["engagement_events"], 1)

    def test_retention_curve_buckets(self):
        events = [
            {"event_type": "delayed_recall", "subject_ref": "s", "occurred_at": "t", "details": {"delay_days": 1, "success": True}},
            {"event_type": "delayed_recall", "subject_ref": "s", "occurred_at": "t", "details": {"delay_days": 2, "success": True}},
            {"event_type": "delayed_recall", "subject_ref": "s", "occurred_at": "t", "details": {"delay_days": 2, "success": False}},
            {"event_type": "delayed_recall", "subject_ref": "s", "occurred_at": "t", "details": {"delay_days": 40, "success": True}},
        ]
        curve = retention_curve(events)
        by_bucket = {row["bucket"]: row for row in curve}
        self.assertEqual(by_bucket["1-3"]["attempts"], 2)
        self.assertEqual(by_bucket["1-3"]["success_rate"], 0.5)
        self.assertEqual(by_bucket["30+"]["success_rate"], 1.0)
        self.assertIsNone(by_bucket["3-7"]["success_rate"])

    def test_store_round_trip_local_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "events.sqlite3"
            store = EventStore(path)
            store.record("independent_implementation", "competency:e078:2.1:riemann-sums", {"tests_passed": True})
            store.close()
            store = EventStore(path)
            events = store.events("competency:e078:2.1:riemann-sums")
            self.assertEqual(len(events), 1)
            self.assertEqual(events[0]["details"]["tests_passed"], True)
            store.close()


class ExportTests(unittest.TestCase):
    def make_artifact(self, directory, name="render.mp4"):
        path = Path(directory) / name
        path.write_bytes(b"fake-mp4-bytes")
        return path

    def valid_manifest(self, directory):
        path = Path(directory) / "render.manifest.json"
        path.write_text(json.dumps({
            "scene_module": "scenes/demo.py", "scene_class": "Demo", "quality": "-ql",
            "inputs": [], "output": "render.mp4", "started_at": "t", "finished_at": "t2",
            "manim_version": "0.18.1",
        }), encoding="utf-8")
        return path

    def test_manifest_validation(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = validate_render_manifest(self.valid_manifest(tmp))
            self.assertEqual(data["scene_class"], "Demo")

    def test_unfinished_manifest_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self.valid_manifest(tmp)
            data = json.loads(path.read_text(encoding="utf-8"))
            data["finished_at"] = None
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaises(ValueError):
                validate_render_manifest(path)

    def test_stage_and_approval_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            artifact = self.make_artifact(tmp)
            self.valid_manifest(tmp)
            record = stage_bundle(tmp, [{
                "path": str(artifact),
                "kind": "manim-render",
                "attribution": "scene by learner; pipeline ebbifold studio",
                "provenance": {"source": "studio render", "manifest": "render.manifest.json"},
                "references": {"competency_ids": ["competency:e078:2.1:riemann-sums"]},
            }], "casino-video")
            self.assertFalse(record["publishable"])
            # publishing refuses without owner approval
            with self.assertRaises(PermissionError):
                finalize_for_publish(tmp, "casino-video")
            # owner writes approval themselves
            (Path(tmp) / "casino-video" / "OWNER-APPROVED.txt").write_text("approved by owner\n", encoding="utf-8")
            record = finalize_for_publish(tmp, "casino-video")
            self.assertTrue(record["publishable"])

    def test_unattributed_artifact_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            artifact = self.make_artifact(tmp)
            with self.assertRaises(ValueError):
                stage_bundle(tmp, [{"path": str(artifact)}], "bad-bundle")

    def test_filename_collision_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            sub_a = Path(tmp) / "a"
            sub_b = Path(tmp) / "b"
            sub_a.mkdir()
            sub_b.mkdir()
            first = self.make_artifact(sub_a)
            second = self.make_artifact(sub_b)
            with self.assertRaises(ValueError):
                stage_bundle(tmp, [
                    {"path": str(first), "attribution": "x", "provenance": {"source": "y"}, "references": {"competency_ids": ["c"]}},
                    {"path": str(second), "attribution": "x", "provenance": {"source": "y"}, "references": {"competency_ids": ["c"]}},
                ], "collision-bundle")

    def test_restaging_voids_prior_approval(self):
        with tempfile.TemporaryDirectory() as tmp:
            artifact = self.make_artifact(tmp)
            bundle = Path(tmp) / "restage"
            bundle.mkdir()
            (bundle / "OWNER-APPROVED.txt").write_text("stale approval\n", encoding="utf-8")
            stage_bundle(tmp, [
                {"path": str(artifact), "attribution": "x", "provenance": {"source": "y"}, "references": {"competency_ids": ["c"]}}
            ], "restage")
            self.assertFalse((bundle / "OWNER-APPROVED.txt").exists())
            with self.assertRaises(PermissionError):
                finalize_for_publish(tmp, "restage")

    def test_manim_render_requires_valid_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            artifact = self.make_artifact(tmp)
            with self.assertRaises(ValueError):
                stage_bundle(tmp, [{
                    "path": str(artifact),
                    "kind": "manim-render",
                    "attribution": "x",
                    "provenance": {"source": "studio render"},
                }], "no-manifest")



class ExportSecurityTests(unittest.TestCase):
    """Regression tests for the approval-gate hardening."""

    def make_file(self, directory, name, content=b"x"):
        path = Path(directory) / name
        path.write_bytes(content)
        return path

    def artifact(self, path):
        return {
            "path": str(path),
            "attribution": "x",
            "provenance": {"source": "y"},
            "references": {"competency_ids": ["c"]},
        }

    def test_reserved_filename_artifact_refused(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            evil = self.make_file(tmp, "OWNER-APPROVED.txt")
            with self.assertRaises(ValueError):
                stage_bundle(tmp, [self.artifact(evil)], "b")

    def test_bundle_name_traversal_refused(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            artifact = self.make_file(tmp, "a.bin")
            for bad in ("../escape", "/absolute", ".."):
                with self.assertRaises(ValueError):
                    stage_bundle(tmp, [self.artifact(artifact)], bad)

    def test_tampered_artifact_fails_finalize(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            artifact = self.make_file(tmp, "a.bin")
            stage_bundle(tmp, [self.artifact(artifact)], "b")
            staging = Path(tmp) / "b"
            (staging / "OWNER-APPROVED.txt").write_text("approved" + chr(10), encoding="utf-8")
            (staging / "a.bin").write_bytes(b"tampered")
            with self.assertRaises(ValueError):
                finalize_for_publish(tmp, "b")


class EventIntegrityTests(unittest.TestCase):
    def make_store(self, tmp):
        return EventStore(Path(tmp) / "events.sqlite3")

    def test_delayed_recall_requires_valid_details(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            store = self.make_store(tmp)
            with self.assertRaises(ValueError):
                store.record("delayed_recall", "s", {"delay_days": 3})  # no success bool
            with self.assertRaises(ValueError):
                store.record("delayed_recall", "s", {"success": True})  # no delay
            store.close()

    def test_failed_recall_never_demonstrates_mastery(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            store = self.make_store(tmp)
            store.record("delayed_recall", "s", {"delay_days": 2, "success": False})
            report = mastery_report(store.events())
            self.assertFalse(report["subjects"]["s"]["demonstrated"])
            store.close()

    def test_empty_subject_ref_does_not_broaden_query(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            store = self.make_store(tmp)
            store.record("material_viewed", "a")
            store.record("material_viewed", "b")
            self.assertEqual(len(store.events("")), 0)
            self.assertEqual(len(store.events(None)), 2)
            store.close()

    def test_timestamps_normalized_to_utc(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            store = self.make_store(tmp)
            store.record("material_viewed", "a", occurred_at="2026-01-01T12:00:00+05:00")
            stamp = store.events()[0]["occurred_at"]
            self.assertIn("+00:00", stamp)
            self.assertTrue(stamp.startswith("2026-01-01T07:00"))
            store.close()


if __name__ == "__main__":
    unittest.main()
