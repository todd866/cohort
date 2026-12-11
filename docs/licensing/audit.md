# Licensing, copyright, and attribution audit (#62)

Component-level audit of licenses, provenance, and ownership in this
repository, compiled 2026-11-30. **This document records evidence and proposes
wording; it does not make legal assertions. Items marked ⚠ unresolved require
human review before merge.** The root software license remains MIT. No
Apache-2.0 migration, dual licensing, or reassignment of third-party rights is
proposed.

The inventory records the tree at the audit date. Live synthetic review fixtures
now live under `engine/tests/fixtures/review-corpus/`.

## 1. Component inventory

| Component | License | Copyright holder (per repo evidence) | Provenance |
|---|---|---|---|
| Python engine (`engine/src/ebbifold/`) | MIT (`LICENSE`) | 2025–2026 MD3 Contributors | Ported from `todd866/cohort` (MIT); new port work inherits the root grant |
| Scheduler/manifold golden fixtures (`engine/tests/fixtures/`) | MIT (with engine) | MD3 Contributors | Exported from upstream TypeScript for parity; see `docs/typescript-cutover.md` |
| Root `LICENSE` | MIT | 2025–2026 MD3 Contributors | Inherited upstream notice — **must be preserved verbatim** |
| `LICENSE-CONTENT.md` | CC BY 4.0 grant text + exceptions | MD3 contributors (attribution string) | Inherited content boundary |
| E078 calculus corpus (`open-content/calculus/`) | CC BY 4.0 | authored for ebbifold (#32); all 13 provenance envelopes record attribution "ebbifold contributors" | Original work authored in this fork |
| Inherited USMLE/module/card banks (`open-content/usmle/`, `open-content/modules/`) | CC BY 4.0 (MD3-owned items); per-source terms for evidence quotes | MD3 contributors | Inherited, frozen, regression-only (#61) |
| `open-content/medical-figures/` | MIT (nested `LICENSE`) | 2025–2026 MD3 Contributors | Inherited; proposed removal tranche in `docs/inventory/corpus-retirement.md` |
| `open-content/anatomy-scaffolds/` (except `focus-figures/`) | MIT (nested `LICENSE` files) | 2025–2026 MD3 Contributors | Inherited; proposed removal tranche |
| `open-content/anatomy-scaffolds/focus-figures/` | CC BY 4.0-style adaptation notice (nested `LICENSE` is not MIT) | adapted from public-domain Gray's Anatomy plates | Inherited; proposed removal tranche — reuse terms differ from the MIT scaffolds |
| `open-content/gamsat/` structured records | CC BY 4.0 per in-record `licence` metadata | MD3 contributors (inherited) | Project-authored compilations with verified per-record metadata |
| `open-content/gamsat/` quoted passages and source material | unsettled ⚠ | unknown | Inherited ACER quotations; rights review required before any use; quarantined; proposed removal tranche |
| Course catalog (`curriculum/catalog-202607.json`) | factual metadata; CC BY 4.0 for original structure ⚠ | compilation of public program-guide facts | Factual course metadata is not copyrightable in the same way as prose; registry structure is original |
| JSON schemas (`schemas/`) | MIT (with engine) ⚠ verify | authored in this fork | Contracts for registry/corpus/attempt records |
| Labs (`labs/python/`) | MIT (with engine) ⚠ undocumented | authored in this fork (#33, #34) | Starter code, hints, reference solutions |
| Docs, AGENTS.md, policies (`docs/`, `AGENTS.md`) | CC BY 4.0 as documentation ⚠ ambiguous — see §3 | mixed upstream/fork authorship | `LICENSE-CONTENT.md` covers "documentation" under CC BY 4.0 |

## 2. Required preservation

- The MIT copyright notice `Copyright (c) 2025–2026 MD3 Contributors` and the
  MIT permission notice in `LICENSE` are legally required for the inherited
  software and must remain, including in copies or substantial portions.
- Nested MIT licenses inside `open-content/medical-figures/` and
  `open-content/anatomy-scaffolds/` apply to that content while it remains in
  the tree. If the owner approves the removal tranche (#61), the corresponding
  exceptions in `LICENSE-CONTENT.md` are dropped in the same change and this
  audit retains the historical record.
- Attribution to `todd866/cohort` in README and port documentation is
  preserved. Upstream's deployment (cohort.md) is not served here.
- Evidence passages in `usmle/step1/sources.json` keep per-source terms
  (predominantly U.S.-government public domain); nothing relicenses them.

## 3. Ebbifold-specific copyright — ⚠ proposed wording for human review

New work authored in this fork (calculus corpus, labs, schemas, registry
structure, these policy documents) currently inherits the upstream attribution
string "MD3 contributors" in some places and has no notice in others. That
string is accurate for upstream-authored material but does not identify the
fork's own contributors.

**Proposed policy (PENDING OWNER REVIEW — not yet adopted):**

> New original contributions to ebbifold are Copyright (c) 2026 the ebbifold
> contributors, and are licensed MIT (software) or CC BY 4.0 (original
> educational content), preserving all inherited MD3 notices. Attribution for
> new educational content may be given as "ebbifold contributors" with a link
> to this repository, while inherited MD3-authored content keeps the
> "MD3 contributors" attribution string.

Open questions flagged for the owner:

1. The E078 corpus (`open-content/calculus/e078-v1.json`) already records
   attribution as "ebbifold contributors" in all 13 provenance envelopes —
   the committed metadata matches the proposal, and no envelope or fixture
   change is needed. This question is recorded as resolved by inspection.
2. ⚠ AI-assisted authorship: substantial new scaffolding is agent-generated
   under the owner's direction. Whether and how copyright attaches is an
   unsettled legal question; the proposal assigns ownership to "the ebbifold
   contributors" as the practical arrangement but the owner should confirm.
3. ⚠ Per-artifact licenses for future Hugging Face datasets and rendered
   videos must be chosen explicitly at publication time (CC BY 4.0 recommended
   for original educational videos; dataset licenses depend on source rights —
   the existing `rmems` telemetry datasets on Hugging Face carry their own
   recorded licenses). No default is assumed.
4. ⚠ `open-content/gamsat/` has no license evidence in-tree. It is proposed
   for removal rather than relicensing.

## 4. Package metadata and consistency

- `engine/pyproject.toml` declares `license = { text = "MIT" }` — consistent
  with `LICENSE`. No change proposed.
- `labs/engine/pyproject.toml` carries no license field; the MIT root license
  applies. A license field may be added when labs become independently
  distributable — not required now.
- No per-file license headers exist. **Policy (documented-only):** new files
  do not require headers; the root licenses govern. Adding 200+ headers is
  rejected as churn with no legal benefit.
- SPDX identifiers: `LICENSE` is unmodified MIT text, so `MIT` and
  `CC-BY-4.0` are accurate machine-readable identifiers. License-scanning CI
  is unnecessary for a repository this size and is not introduced.

## 5. What this audit deliberately excludes

- No Apache-2.0 migration, no dual licensing, no copyright reassignment.
- No relicensing of third-party material (evidence quotes, textbook metadata,
  Knowt exports — the latter are the owner's own study artifacts and remain
  local, outside version control).
- No license assertions about the WGU institution or its course materials;
  catalog metadata records facts (course codes, titles, credit units) with
  provenance locators, never copied content.
