# ebbifold

Spaced repetition over an embedding of concepts — not a deck of facts.

The name folds three things together: **Ebbinghaus** (the forgetting curve),
**e-fold** (the `e` in exponential decay), and **fold** (this is a fold of
upstream's code into a new stack).

## What this is

ebbifold is a local-first personal AI-engineering study system: a domain-neutral
spaced-repetition engine, a verified calculus study corpus, independent
programming laboratories, and a curriculum registry covering a full
AI-engineering degree. It began as a Python port of
[todd866/cohort](https://github.com/todd866/cohort); the Python package is now
the implementation of record and the inherited TypeScript application has been
retired after golden-fixture parity was captured. ebbifold is not a
medical-review product; the inherited medical corpus remains only as a frozen
regression fixture.

- **Python** (`python/src/ebbifold/`) — adaptive scheduling, the concept-space
  scheduler over embedding vectors, corpus loaders, a CLI, and a local FastAPI
  app with SQLite persistence.
- **Julia** (`julia/`, planned) — the math layer for forgetting-curve fitting
  (`R = e^(−t/S)`), per-concept memory-strength estimation, and half-life
  regression behind a ZMQ boundary.

The port follows one rule above all: **parity before features**. Golden vectors
exported from the upstream TypeScript implementation remain committed under
`python/tests/fixtures/`; Python tests consume those artifacts directly and
never execute TypeScript or Node.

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

`ebbifold-review` exercises the frozen inherited medical corpus; it is a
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

## Educational corpora

|                                                |                                                                                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **AI Engineering study corpus (active)**       | E078 Calculus II starts the math track with original, verified exercises in the review scheduler, under `open-content/calculus/`                                                                                   |
| **Inherited medical corpus (regression-only)** | 556 citation-backed USMLE-style questions plus baseline, module, and card banks under `open-content/usmle/` and `open-content/modules/` — frozen upstream validation fixtures, quarantined from normal study paths |

The corpus is frozen: the JSON files under `open-content/` are the data
contract. Python reads them as-is — no format conversion, no re-authoring.
Every record carries its provenance envelope, and admission is fail-closed:
nothing unverified enters the bank.

The inherited medical banks are retained solely as the regression oracle for
corpus admission and scheduler behavior (#61). They are not a study path and
not medical advice. The installed CLI and review API still load them as the
explicit regression/demo surface for that oracle — this is a test fixture
role, not a product surface. Their proposed retirement tranche is tracked in
`docs/inventory/medical-retirement.md` pending owner decision.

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
