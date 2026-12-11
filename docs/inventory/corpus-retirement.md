# Medical-surface retirement inventory (#61 Stage A)

File-level inventory of the inherited `todd866/cohort` medical application,
classifying every inherited surface as **remove**, **generalize**,
**retain-regression**, or **retain-attribution**. Compiled 2026-11-30 against
`main` (6ec91ad) with dependency evidence from `python/tests/` (282 passing)
and import tracing. This document is the review artifact required by #61
before any destructive corpus deletion.

The original corpus was retired in #61. The live synthetic replacement is now
under `engine/tests/fixtures/review-corpus/`, and the retired design and operations
notes are under `docs/history/`.

## Historical test baseline

- `uv run pytest -q` in `python/`: **282 passed** (2026-11-30, Windows, Python 3.15).
- `python -m unittest discover -s labs/python/tests -v`: independent lab tests pass.
- The corpus gate (`python/tests/test_corpus.py`) reads the real frozen corpus
  and asserts exact counts: **1357 JSON files, 556 Step 1 questions, 25 baseline
  items, 392 module questions, 2136 cloze cards**. `load_corpus` scans
  `open-content/**` recursively except `open-content/calculus/` (which has
  its own independent gate), so every JSON removal under the regression
  trees (`usmle/`, `modules/`, and the other medical banks) changes the
  regression oracle. Calculus removals are governed by the calculus gate instead.

## Inventory

### Runtime and engine surfaces

| Path | Classification | Evidence |
|---|---|---|
| `python/src/ebbifold/scheduler/`, `manifold/`, `adaptive.py` | retain (domain-neutral) | No medical identifiers; ported upstream scheduler, parity-gated by committed fixtures |
| `python/src/ebbifold/corpus/` loaders | retain-regression | Load the frozen corpus; required by the corpus gate |
| `python/src/ebbifold/corpus/models.py` `attribution: Literal["MD3 contributors"]` | retain-attribution | Required provenance literal for inherited content; removing it breaks admission of inherited records |
| `python/src/ebbifold/review/cli.py` | retain-regression, re-document | Domain-neutral review loop, but its examples/default usage exercise the inherited USMLE corpus. Not the learner study path; `learning_cli.py` is |
| `python/src/ebbifold/review/learning_cli.py` | retain (domain-neutral study path) | E078 study sessions; no medical dependency |
| `python/src/ebbifold/review/api.py`, `store.py` | retain (domain-neutral) | FastAPI/SQLite memory boundary; corpus-agnostic |
| Dependencies in `python/pyproject.toml` | retain | fastapi, jsonschema, numpy, pydantic, uvicorn, httpx/pytest/pytest-cov — all domain-neutral; **no medical-specific dependency exists** |
| Node/TypeScript/Prisma toolchain | already removed | Retired in Phase 4c (#18/#25); only `.gitignore` residue remains, still useful |

### Corpus and content (`open-content/`)

| Path | Size | JSON files | Classification | Evidence |
|---|---|---|---|---|
| `usmle/step1/` | 3.3 M | 569 | retain-regression (quarantined) | Load-bearing: counts, provenance shape, answer-key integrity, fail-closed admission tests; required regression oracle per #8/#10/#18 |
| `modules/` | 4.7 M | 540 | retain-regression (quarantined) | Load-bearing: 392 module questions + 2136 cloze cards asserted by the gate |
| `calculus/` | 28 K | 1 | retain permanently | E078 verified study corpus — the active educational corpus (#32) |
| `gamsat/` | 204 K | 13 | **proposed removal — human decision required** | No runtime or test reference found in `python/`, `labs/`, `schemas/`, `curriculum/`; but inside the `rglob` scan, so removal requires re-baselining the 1357-file oracle |
| `medical-figures/` | 229 M | 227 | **proposed removal — human decision required** | No runtime or test reference; largest artifact in the repository; referenced by `LICENSE-CONTENT.md` exceptions, which must be updated in the same tranche |
| `anatomy-scaffolds/` | 11 M | 8 | **proposed removal — human decision required** | No runtime or test reference; carries its own MIT licence files referenced by `LICENSE-CONTENT.md` |
| `open-content/README.md` | — | — | generalized (this PR) | Removed obsolete `npm run` gate commands (retired TypeScript toolchain) and reframed as regression corpus documentation |

### Documentation and branding

| Path | Classification | Evidence |
|---|---|---|
| `README.md` | generalized (this PR) | USMLE corpus reframed as inherited regression fixture; AI-engineering study paths presented first; trademark disclaimer retained as required attribution |
| `CONTRIBUTING.md` | generalized (this PR) | Corpus stewardship section reframed; licence boundary preserved |
| `docs/history/designs/2026-07-30-usmle-*.md`, `2026-08-01-*.md` | retain-attribution (historical) | Dated design records; historically accurate migration documentation, do not rewrite |
| `docs/history/ops/FOSS_DISTRIBUTION.md`, `GENERATED_CONTENT_BUILDS.md`, `UPSTREAM_CORPUS_RELEASE.md` | retain-attribution (historical) | Ops records for the inherited release pipeline; describe the frozen corpus's provenance contract |
| `docs/python-port-plan.md`, `docs/typescript-cutover.md` | retain-attribution (historical) | Migration documentation required for fixture provenance |
| `LICENSE`, `LICENSE-CONTENT.md` | retain-attribution | MIT software grant and CC BY 4.0 content boundary; see `docs/licensing/audit.md` |
| `.idea/` (7 files) | **removed from version control (this PR)** | Machine-specific JetBrains project state; preserved locally on disk, now gitignored |

## Regression-coverage analysis for the proposed deletion tranche

Removing `gamsat/`, `medical-figures/`, and `anatomy-scaffolds/` (248 JSON
files, ~240 MB) requires:

1. Re-baselining `EXPECTED_CORPUS_COUNTS["json_files"]` from 1357 to 1109 in
   `python/src/ebbifold/corpus/loaders.py` — or replacing the raw file-count
   oracle with per-tree counts, which is the more durable design.
2. Updating `LICENSE-CONTENT.md` to drop the exceptions for absent content
   while preserving the upstream attribution record in this inventory.
3. Confirming no loader, test, or doc example references the tranche (verified
   2026-11-30: none found outside the recursive file-count oracle).

Removing `usmle/` and `modules/` is a **separate, larger decision**: they are
the regression oracle for scheduler-adjacent corpus admission. #61 requires
demonstrating equivalent domain-neutral synthetic-fixture coverage first, then
explicit human approval. That demonstration is not part of this PR.

**Decision requested from the repository owner** (recorded in the PR body and
the stack manifest): approve or defer the 248-file asset tranche; the USMLE
and module banks stay quarantined as regression-only either way.

## What this PR does not do

- No corpus JSON is modified, converted, or re-authored (data contract).
- No scheduler behavior change; no engine rewrite.
- No deletion under `open-content/` — pending the owner decision above.
- No Git history rewriting; upstream attribution is preserved.
