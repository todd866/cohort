"""Ingestion and lesson-authoring tests — fixtures are synthetic/self-made."""
import json
import unittest
from pathlib import Path

from ebbifold.ingest import index as index_mod
from ebbifold.ingest.knowt import parse_flashcard_tsv, parse_notes_markdown
from ebbifold.ingest.lessons import admit_resource, validate_lesson
from ebbifold.ingest.pdf import inspect_pdf


class KnowtTests(unittest.TestCase):
    def test_parse_tsv_cards(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cards.tsv"
            path.write_text("sigma notation\t$\\sum_{i=1}^n$ shorthand\npartition\tsplit of [a,b]\n", encoding="utf-8")
            cards = parse_flashcard_tsv(path, authorization="test-fixture-authorized")
            self.assertEqual(len(cards), 2)
            self.assertEqual(cards[0].term, "sigma notation")
            self.assertEqual(cards[0].line, 1)
            self.assertEqual(cards[0].provenance["format"], "knowt-tsv")

    def test_malformed_line_raises(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "bad.tsv"
            path.write_text("no tab here\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                parse_flashcard_tsv(path, authorization="test-fixture-authorized")

    def test_notes_preamble_preserved(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "notes.md"
            path.write_text("intro before headings\n# First\nbody\n", encoding="utf-8")
            notes = parse_notes_markdown(path, authorization="test-fixture-authorized")
            self.assertIn("intro before headings", notes.get("preamble", ""))

    def test_notes_outline_preserves_structure(self):
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "2.1-notes.md"
            path.write_text("# 2.1 Approximating Areas\nintro\n## Sigma notation\nbody\n", encoding="utf-8")
            notes = parse_notes_markdown(path, authorization="test-fixture-authorized")
            self.assertEqual(notes["title"], "2.1 Approximating Areas")
            self.assertEqual(len(notes["sections"]), 2)
            self.assertEqual(notes["sections"][1]["level"], 2)


class PdfTests(unittest.TestCase):
    def test_inspect_minimal_pdf(self):
        # blank one-page PDF written with pypdf itself — verifies page
        # counting without depending on any external or restricted document
        import tempfile
        from pypdf import PdfWriter
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "tiny.pdf"
            writer = PdfWriter()
            writer.add_blank_page(width=10, height=10)
            with open(path, "wb") as handle:
                writer.write(handle)
            info = inspect_pdf(path)
            self.assertEqual(info.page_count, 1)
            self.assertFalse(info.has_text_layer)
            self.assertTrue(info.extraction_notes)


class LessonTests(unittest.TestCase):
    def valid_doc(self):
        return {
            "type": "worked-example",
            "title": "Riemann sum of x^2 on [0,2]",
            "provenance": {"source": "learner-authored", "locator": "local", "author": "learner", "authored_locally": True},
            "rights": "original-learner-work",
            "body": {"steps": []},
        }

    def test_valid_document_admitted(self):
        self.assertEqual(validate_lesson(self.valid_doc()), [])
        admitted = admit_resource(self.valid_doc(), {"course:e078"})
        self.assertEqual(admitted["type"], "worked-example")

    def test_missing_provenance_refused(self):
        doc = self.valid_doc()
        doc["provenance"] = {}
        with self.assertRaises(ValueError):
            admit_resource(doc)

    def test_unknown_rights_refused(self):
        doc = self.valid_doc()
        doc["rights"] = "whatever"
        with self.assertRaises(ValueError):
            admit_resource(doc)

    def test_unknown_course_link_refused(self):
        doc = self.valid_doc()
        doc["course_ids"] = ["course:does-not-exist"]
        with self.assertRaises(ValueError):
            admit_resource(doc, {"course:e078"})
        doc["course_ids"] = ["course:e078"]
        admit_resource(doc, {"course:e078"})

    def test_all_content_types_have_meaning(self):
        for ctype in ("outline", "mock-exam", "mastery-assessment", "hints"):
            doc = self.valid_doc()
            doc["type"] = ctype
            self.assertEqual(validate_lesson(doc), [])

    def test_unknown_competency_link_refused(self):
        doc = self.valid_doc()
        doc["competency_ids"] = ["competency:does-not-exist"]
        with self.assertRaises(ValueError):
            admit_resource(doc, registry_course_ids={"course:e078"}, registry_competency_ids={"competency:riemann-sums"})

    def test_links_without_registry_fail_closed(self):
        doc = self.valid_doc()
        doc["course_ids"] = ["course:e078"]
        with self.assertRaises(ValueError):
            admit_resource(doc)

    def test_unverified_authorship_claim_refused(self):
        doc = self.valid_doc()
        doc["provenance"] = {"source": "some-file"}
        with self.assertRaises(ValueError):
            admit_resource(doc)


class IndexTests(unittest.TestCase):
    def test_index_round_trip(self):
        import tempfile
        entry = index_mod.entry_for_file(
            "e078/section-2.1-notes.md", "study-notes", "restricted-local-only",
            {"source": "knowt-export", "locator": "local library"},
            links={"course_ids": ["course:e078"]},
        )
        index = index_mod.build_index([entry])
        with tempfile.TemporaryDirectory() as tmp:
            path = index_mod.write_index(index, Path(tmp) / "resource-index.json")
            loaded = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(loaded["entries"][0]["rights"], "restricted-local-only")
            self.assertEqual(loaded["version"], 1)


if __name__ == "__main__":
    unittest.main()
