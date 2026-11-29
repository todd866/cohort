# Course and competency registry

The versioned registry is `curriculum/catalog-202607.json`; its
contract is `schemas/course-competency-registry-v1.json`. The 202607 catalog
records the public program guide metadata (institutional catalog, pp. 130–131,
published April 27, 2026). Course codes, titles, and credit units are catalog
facts. The seven curriculum groupings are an internal learning-track proposal,
not official departments. Python, Rust, Julia, SQL, C#, and web are separate
enrichment tracks and add no catalog courses or credit units.

Chapter and competency content is independent of the catalog. Unknown outlines
are represented as unknown and empty, not inferred from course order. Catalog
assessment types are unknown unless verified. Coverage states (`planned`,
`authored`, `verified`, `published`) describe content progress and do not
change catalog metadata. The manifest contains no learner enrollment, transfer,
completion, or term-order data.

## Reading the registry

Python clients can load and navigate the validated data without adding course
branches to the scheduler:

```python
from ebbifold.learning_registry import load_registry

registry = load_registry()
course = registry.get_course("E078")
section = registry.get_section("section:e078:2.1")
```

`get_section` returns the owning course and chapter, section competencies,
linked resources and media, prerequisite edges, lessons, practice sessions,
labs, assessments, and paths.
Other repository layers (dashboard, lesson authoring, scheduler integrations,
and analytics) should consume these shared IDs and query methods rather than
maintain another catalog.

E078 §2.1 has stable project competency IDs for the skills named in issue #31.
They are not official competency identifiers or claims of official alignment.
Its resource, lesson, practice-session, lab, and assessment records are marked
`planned`; resource content is absent. This contract makes the first slice
browsable while leaving corpus content and mathematical verification to issue
#32 and authoring to issue #41. Prerequisite edges are empty until verified
relationships are authored. A listed section learning path follows the supplied
course outline and is not a prerequisite graph. In a prerequisite edge,
`fromCompetencyId` is the prerequisite and `toCompetencyId` is the competency
that depends on it.

## Adding a catalog revision or learning content

1. Add a new versioned manifest rather than rewriting the previous catalog
   version. Record the source publication date and precise source locator;
   preserve unknown or unverified metadata as `unknown`.
2. Register course codes and credit units from the source, then add a stable
   `course:<code-lowercase>` ID. Do not encode enrollment or completion status.
3. Use stable IDs for courses, chapters, sections, competencies, assessments,
   lessons, labs, resources, and media assets. Content edits should not rename
   existing competency IDs. Add provenance for each source-backed record.
4. Add only known chapter/section details. Mark absent outlines unknown and
   leave their arrays empty. Use explicit prerequisite edges only for verified
   dependencies; their graph must remain acyclic.
5. Link authored resources to competencies and sections, record their coverage
   state, rights, and provenance in their content records, and keep personal
   learner state outside the public manifest.
6. Validate the manifest and add navigation/contract tests. New courses,
   tracks, and competencies require data and tests, not scheduler or engine
   branches.

Run the focused checks from `python/` with `uv run --no-sync pytest -q
tests/test_learning_registry.py`.
