import json
import unittest
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
REPOSITORY_ROOT = LAB_ROOT.parents[1]


class ManifestTests(unittest.TestCase):
    def test_manifest_paths_and_workspace_conventions_exist(self):
        manifest = json.loads((REPOSITORY_ROOT / "labs/manifest.json").read_text())
        self.assertEqual(
            set(manifest["workspaces"]),
            {"python", "rust", "julia", "sql", "csharp", "web"},
        )
        for relative_path in manifest["workspaces"].values():
            self.assertTrue((REPOSITORY_ROOT / "labs" / relative_path).is_dir())

    def test_exercise_artifacts_exist_and_registry_is_not_guessed(self):
        manifest = json.loads((REPOSITORY_ROOT / "labs/manifest.json").read_text())
        pilot = next(e for e in manifest["exercises"] if e["id"] == "E078-SEC2.1-RIEMANN-SUM")
        self.assertEqual(pilot["course_code"], "E078")
        self.assertEqual(pilot["competency_ids"], ["competency:e078:2.1:riemann-sums"])
        self.assertEqual(pilot["registry_status"], "linked")
        for exercise in manifest["exercises"]:
            paths = [
                exercise["tests"],
                exercise["starter"],
                *exercise.get("hints", []),
                *exercise.get("reference_solutions", []),
            ]
            if "attempt_metadata" in exercise:
                paths.append(exercise["attempt_metadata"])
            if "resources" in exercise:
                paths.append(exercise["resources"])
            if "working_dir" in exercise:
                paths.append(exercise["working_dir"])
            base = REPOSITORY_ROOT if exercise.get("path_base") == "repo" else REPOSITORY_ROOT / "labs"
            for path in paths:
                self.assertTrue(
                    (base / path).exists(),
                    f"{exercise['id']}: {path}",
                )

    def test_variants_point_back_at_the_pilot(self):
        manifest = json.loads((REPOSITORY_ROOT / "labs/manifest.json").read_text())
        pilot = next(e for e in manifest["exercises"] if e["id"] == "E078-SEC2.1-RIEMANN-SUM")
        declared = set(pilot["optional_variants"])
        variants = [e for e in manifest["exercises"] if e.get("variant_of") == pilot["id"]]
        self.assertEqual(
            declared, {e["workspace"].rstrip("/") for e in variants}
        )
        for variant in variants:
            self.assertEqual(variant["variant_of"], pilot["id"])
            self.assertEqual(variant["competency_ids"], pilot["competency_ids"])

    def test_exercise_competency_ids_exist_in_the_registry(self):
        manifest = json.loads((REPOSITORY_ROOT / "labs/manifest.json").read_text())
        catalog = json.loads(
            (REPOSITORY_ROOT / "curriculum/catalog-202607.json").read_text(encoding="utf-8")
        )
        known = {competency["id"] for competency in catalog["competencies"]}
        for exercise in manifest["exercises"]:
            for key in ("competency_ids", "prerequisite_competency_ids"):
                for competency_id in exercise.get(key, []):
                    self.assertIn(competency_id, known, f"{exercise['id']}: {competency_id}")

    def test_pytorch_and_cuda_exercises_are_explicitly_independent_enrichment(self):
        manifest = json.loads((REPOSITORY_ROOT / "labs/manifest.json").read_text())
        by_id = {exercise["id"]: exercise for exercise in manifest["exercises"]}
        for exercise_id in (
            "E077-ENRICH-PYTORCH-TENSOR-AUTOGRAD",
            "C952-ENRICH-CUDA-VECTOR-ADD",
        ):
            exercise = by_id[exercise_id]
            self.assertEqual(exercise["official_alignment"], "unknown-independent-enrichment")
            self.assertIn("not an official WGU", exercise["alignment_note"])
            self.assertEqual(exercise["reference_solutions"], [])
            self.assertTrue((REPOSITORY_ROOT / exercise["delayed_recall"]).is_file())


if __name__ == "__main__":
    unittest.main()
