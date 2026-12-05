# Open educational content

This directory holds redistributable educational content plus the frozen
inherited regression corpus. Content with unresolved rights (currently
`gamsat/`) is quarantined and must not be redistributed until the owner
approves its license or removal. It is deliberately separate from private
course, textbook, deck, and social-media material, which must never be
committed.

Unless a file records another compatible licence, original educational content
here is licensed under CC-BY-4.0 as described in `LICENSE-CONTENT.md`.
The exact U.S.-government passages in `usmle/step1/sources.json` remain public
domain with their recorded source attribution and rights URLs; those quotations
are not relicensed as CC BY. The registry is classified per source, so any
future source keeps its own recorded compatible terms rather than inheriting
the current entries' public-domain status. Unresolved or nonredistributable
terms fail the exporter.

The versioned course catalog and its registry contract are documented in
`docs/course-registry.md`; catalog metadata is separate from this corpus and
local learner records.

Presence in this directory is not enough for release. Each item must pass its
versioned provenance contract, source-registry checks, content validation, and
the corpus release gate. Unknown rights fail closed.

## Active study corpus — Calculus II (E078)

- `calculus/e078-v1.json` — the verified E078 practice and mastery corpus.
  See `calculus/README.md` for coverage, answer formats, and the audit command.

## Inherited medical corpus — frozen regression fixture

The USMLE Step 1 bank, module questions, and cloze cards under `usmle/` and
`modules/` are inherited from upstream (`todd866/cohort`). They are retained
solely as the regression oracle for corpus admission and scheduler behavior
(#61). They are not a study path, not a product surface, and not medical
advice. Proposed retirement tranches and their regression-coverage analysis
are tracked in `docs/inventory/medical-retirement.md`; destructive removal
requires an explicit owner decision.

- Questions: `usmle/step1/questions/<domain>/*.json`
- Evidence registry: `usmle/step1/sources.json`
- Baseline membership: `usmle/step1/baseline-v1.json`
- Release allowlist: `usmle/step1/release-v1.json`

The Python corpus tests (`python/tests/test_corpus.py`) are the active
validation gate. The historical Node.js release pipeline (`npm run
foss:boundary:audit` and companions) was retired with the TypeScript
application; see `docs/typescript-cutover.md`.

`sources.json` is a dated verification receipt, not a permanent assertion. Its
HTTPS URLs, exact passages, rights pages, `verifiedAt` date, and quote-set
SHA-256 must be rechecked and intentionally refreshed when the evidence changes.
Because the corpus is frozen, the receipt stands as a historical record of the
last upstream verification rather than a live release gate.

Do not copy or paraphrase commercial question-bank stems, options,
explanations, proprietary diagrams, or deck wording into this tree.
