# E078 ingestion pilot — verified source inventory and workflow

Progressive expansion per #47: start where sources are accessible and
authorized, prove the pipeline, expand as permissions permit. Everything
here stays local; restricted material is never committed.

## Verified local sources (recon 2026-11-30)

**zyBooks chapter exports** — `Section 2..8 Calculus.pdf` in the course
folder. Page counts verified: ch2 = 208, ch3 = 194, ch4 = 167, ch5 = 109,
ch6 = 173, ch7 = 124, ch8 = 126. **The PDFs are rasterized** (no text
layer): `ingest.pdf.inspect_pdf` reports page-level provenance only, and
section text cannot be extracted without OCR (tesseract not installed).
Section structure instead comes from the Knowt notes, cross-checked
against the exports.

**Knowt exports (learner-authorized)** — flashcard sets are TSV,
`term<TAB>definition` per line with LaTeX inline in single dollars;
notes are markdown per section. The notes yielded the complete zyBooks
section numbering, including sections missing from the initial catalog:
4.5–4.6 (numerical integration), 6.7, 8.2 — now registered in `curriculum/catalog-202607.json`.

**Exam preparation, study guides, formula sheets, deep dives** — present
in the course folder; admit progressively with page-level provenance.

## Workflow

1. **Inspect** — `ingest.pdf.inspect_pdf` for page counts, titles,
   outlines; record `extraction_notes` honestly (rasterized = no text
   layer). Never fabricate a table of contents.
2. **Parse** — `ingest.knowt.parse_flashcard_tsv` / `parse_notes_markdown`
   produce provenance-carrying records; malformed input raises rather
   than silently dropping cards.
3. **Author** — lessons are JSON documents validated by
   `ingest.lessons.validate_lesson` against the reusable content types:
   outline, study-notes, explanation, worked-example, flashcard-set,
   practice-problems, mock-exam, lab, research-reference, hints,
   visualization, mastery-assessment.
4. **Admit** — `ingest.lessons.admit_resource` is fail-closed: provenance
   and rights are required, unknown course links are refused, and rights
   must be one of the declared values. Restricted sources are marked
   `restricted-local-only` and never leave the machine.
5. **Index** — call `ingest.index.write_index` with a path under the
   gitignored `.tmp/` directory; entries store library-relative paths,
   provenance, rights, and caller-supplied links. Validate links against
   the registry at admission time (step 4) — the indexer stores but does
   not re-validate them.

## Rights boundaries

- zyBooks content: restricted, local-only, no redistribution — index
  references only, never copied into git.
- Knowt exports: learner-authored study material for the learner's own
  use; flashcard terms quoting textbook definitions inherit the source's
  restrictions.
- Original lessons, worked examples, and mock exams written by the
  learner: `original-learner-work`, CC BY 4.0-eligible per
  LICENSE-CONTENT.md when deliberately exported.

## What is not built yet

- OCR ingestion for the rasterized exports (needs tesseract or manual
  transcription — owner's call).
- Automated TOC reconstruction beyond the Knowt-derived structure.
- Ingestion for courses beyond E078 (no accessible sources yet).
