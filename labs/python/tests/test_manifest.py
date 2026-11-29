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
        exercise = manifest["exercises"][0]
        self.assertEqual(exercise["course_code"], "E078")
        self.assertEqual(exercise["competency_ids"], [])
        self.assertEqual(exercise["registry_status"], "awaiting-canonical-ids")
        for path in [
            exercise["tests"],
            exercise["starter"],
            *exercise["hints"],
            *exercise["reference_solutions"],
            exercise["attempt_metadata"],
        ]:
            self.assertTrue((REPOSITORY_ROOT / "labs" / path).exists(), path)


if __name__ == "__main__":
    unittest.main()
