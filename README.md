# Ebbifold

## Start here

[Mathematics → Calculus II for Engineers → Chapter 2, Integration → §2.1 Approximating Areas → Riemann sums](subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/README.md)

Sketch four left rectangles for `x²` on `[0, 1]` and predict the direction of the error. Then open the Julia starter from the lesson. The six implementations share the same topic.

- [Browse subjects](subjects/README.md)
- [Daily practice, private paper records and delayed checks](docs/daily-study.md)
- [Open a saved exercise](docs/study-history.md)
- [How to choose a language](docs/policy/educational-languages.md)
- [Author a lesson](docs/lesson-template.md)
- [Versioned degree catalog](docs/course-registry.md)

## Local review app

```bash
cd python
uv sync --group dev
uv run pytest
uv run ebbifold-review --help
uv run ebbifold-review-api --help
```

The API binds to `127.0.0.1` by default. Learner memory is local runtime data:
SQLite databases default to the user data directory and are gitignored.

`ebbifold-review` exercises the synthetic regression corpus; it is a
regression and scheduler-demonstration loop, not a study path. Daily study uses
the domain-neutral learning CLI below.

## Calculus II study sessions

```bash
cd python
uv run python -m ebbifold.review.learning_cli
uv run python -m ebbifold.review.learning_cli --mastery
uv run python -m ebbifold.review.learning_cli --audit
```

The default session covers E078 §2.1 approximating areas. Use `--section` to
choose one of the verified examples in later chapters. See the
[corpus guide](open-content/calculus/README.md) for coverage, accepted answer
formats, and the lesson and lab links.

## Interactive mathematical laboratory

Run the local Python lab:

```bash
cd python
uv run python -m ebbifold.labs.riemann_app
```

This opens a local Python desktop window using Tkinter. No browser or external service is required. Choose a function, sampling method, rectangle count and rectangle to inspect. Make a prediction to reveal the estimate, exact area, error, and convergence table; the chart can be downloaded as SVG.

The exact-arithmetic implementation is in `python/src/ebbifold/labs/riemann.py`. The lesson metadata uses the registry IDs `lab:e078:2.1:riemann-sums-python` and `competency:e078:2.1:riemann-sums`; official course alignment is unknown.

## PyTorch and CUDA learning laboratories

The isolated PyTorch and CUDA workspaces live under `labs/python/pytorch/` and
`labs/python/cuda/`. They are independent enrichment tracks linked to the
competency registry with official alignment explicitly unknown; they are not
official WGU assessments and are not part of the core engine dependency set.
Start with the CPU tensor/autograd exercise and the CUDA vector-addition CPU
reference, then follow the workspace README files for setup, diagnostics,
PyCharm interpreter selection, tests, and hardware-validation boundaries.

## Study and regression content

The calculus corpus supplies original study items. The legacy-named `open-content/usmle/` and `open-content/modules/` now contain synthetic, domain-neutral regression fixtures. The locked engine suite checks their counts, admission and scheduler parity. The [retirement inventory](docs/inventory/medical-retirement.md) preserves the earlier migration record.

## TypeScript cutover

The upstream Next.js/PostgreSQL application, Node tooling, Prisma schema, and
TypeScript-only CI were removed in Phase 4c. The cutover inventory and fixture
provenance rules are in [docs/typescript-cutover.md](docs/typescript-cutover.md);
the phase plan is in [docs/python-port-plan.md](docs/python-port-plan.md).

## Upstream

This repository is a fork of [todd866/cohort](https://github.com/todd866/cohort)
(main-branch-only copy). Software is MIT (`LICENSE`); original educational
content is CC BY 4.0 (`LICENSE-CONTENT.md`). Attribution to upstream is kept
throughout the port. Upstream's live deployment is
[cohort.md](https://cohort.md); this fork does not serve it.

## Licence and provenance

Software: MIT (`LICENSE`). Original educational content: CC BY 4.0
(`LICENSE-CONTENT.md`). Third-party material keeps its own terms, recorded
beside it; citing a page does not relicense it.

## Trademark

USMLE® is a registered trademark of the Federation of State Medical Boards and
the National Board of Medical Examiners. ebbifold is independent and is not
affiliated with or endorsed by the USMLE program. See
[About USMLE](https://www.usmle.org/about-usmle) and the
[exam security guidance](https://www.usmle.org/what-to-know/exam-security-fairness).
The inherited regression corpus uses original questions, not recalled exam
items. This notice is retained as required upstream attribution for that corpus.
