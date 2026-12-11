"""Dashboard navigation and route tests — runs against real committed data."""
import unittest

from fastapi.testclient import TestClient

from ebbifold.dashboard.api import app
from ebbifold.dashboard.navigation import (
    degree_tree,
    review_status,
    studio_index,
    workspace_index,
)


class NavigationTests(unittest.TestCase):
    def test_degree_tree_covers_full_registry(self):
        tree = degree_tree()
        self.assertEqual(tree["course_count"], 40)
        self.assertEqual(tree["credit_units"], 121)
        self.assertTrue(tree["subjects"])

    def test_e078_is_full_with_textbook_and_sections(self):
        tree = degree_tree()
        e078 = next(c for s in tree["subjects"] for c in s["courses"] if c["code"] == "E078")
        self.assertEqual(e078["availability"], "full")
        self.assertEqual(len(e078["textbooks"]), 1)
        section_count = sum(len(ch["sections"]) for ch in e078["chapters"])
        self.assertEqual(section_count, 40)

    def test_courses_without_content_are_metadata_only(self):
        tree = degree_tree()
        others = [c for s in tree["subjects"] for c in s["courses"] if not c["chapters"] and not c["topics"] and not c["guide"]]
        self.assertTrue(others)
        self.assertTrue(all(c["availability"] == "metadata-only" for c in others))

    def test_workspace_index_covers_all_workspaces(self):
        index = workspace_index()
        self.assertEqual(
            index["workspaces"], ["csharp", "julia", "python", "rust", "sql", "web"]
        )
        kinds = {e["kind"] for e in index["entries"]}
        self.assertEqual(kinds, {"exercise", "project"})
        for entry in index["entries"]:
            self.assertTrue(entry["test_command"])
            self.assertTrue(entry["starter"])

    def test_review_status_never_fabricates(self):
        status = review_status()
        self.assertIn(status["state"], {"no-records", "active", "unreadable"})
        if status["state"] == "no-records":
            self.assertIn("message", status)

    def test_studio_index_lists_scenes(self):
        studio = studio_index()
        self.assertIn("casino_house_edge", studio["scenes"])


class RouteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_home_lists_all_sections_accessibly(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        for section in ("Learn", "Practice", "Review", "Implement", "Experiment", "Mastery Check", "Educational Studio"):
            self.assertIn(section, response.text)
        self.assertIn('aria-label="Dashboard sections"', response.text)

    def test_every_section_route_responds(self):
        from ebbifold.dashboard.api import SECTION_SLUGS

        for section, slug in SECTION_SLUGS.items():
            response = self.client.get(f"/sections/{slug}")
            self.assertEqual(response.status_code, 200, f"{section} at /sections/{slug}")
            self.assertIn(section, response.text)

    def test_learn_section_shows_degree(self):
        response = self.client.get("/sections/learn")
        self.assertEqual(response.status_code, 200)
        self.assertIn("E078", response.text)

    def test_course_page_shows_textbook_sections(self):
        response = self.client.get("/courses/course:e078")
        self.assertEqual(response.status_code, 200)
        self.assertIn("zyBooks", response.text)
        self.assertIn("Approximating Areas", response.text)

    def test_unknown_course_is_404(self):
        self.assertEqual(self.client.get("/courses/course:nope").status_code, 404)

    def test_api_endpoints_return_json(self):
        for route in ("/api/navigation", "/api/workspaces", "/api/review/status", "/api/studio"):
            response = self.client.get(route)
            self.assertEqual(response.status_code, 200, route)
            response.json()


if __name__ == "__main__":
    unittest.main()
