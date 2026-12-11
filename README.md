# Ebbifold

## Start here

Open this repository folder in your IDE, or open a starter file in any editor and use a terminal for the checks. Each course guide links to the lesson, editable starter, and command to check your work. The CLI and editor workflow runs directly from this checkout.

### First exercise · Riemann sums

Sketch four left rectangles for `x²` on `[0, 1]` and predict the direction of the error. Read the [lesson](subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/README.md), then open [the Julia starter](subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/julia/src/RiemannSums.jl) in your editor.

From the repository root, run this in your IDE terminal or PowerShell:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/julia
julia --project=. test/runtests.jl
```

The setup check passes on the untouched starter. The remaining checks report unfinished learner work. Edit one function, save the file, and rerun the command.

### Daily practice from the terminal

From the repository root:

```sh
uv run --locked --project engine python -m ebbifold.study daily
```

### Course guides

- [Calculus II for Engineers · seven chapter guides](subjects/mathematics/calculus-ii/README.md)
- [Data Management Foundations · five SQLite chapters](subjects/data/data-management-foundations/README.md)
- [Introduction to AI Engineering](subjects/artificial-intelligence/intro-to-ai-engineering/README.md)
- [Web Development Foundations](subjects/software/web-development-foundations/README.md)
- [Browse subjects](subjects/README.md)
- [Daily practice, private paper records and delayed checks](docs/daily-study.md)
- [Open a saved exercise](docs/study-history.md)
- [How to choose a language](docs/policy/educational-languages.md)
- [Author a lesson](docs/lesson-template.md)
- [Current courses, additional selections and reading availability](curriculum/README.md)
- [Versioned degree catalog](docs/course-registry.md)

## Calculus II study sessions

```bash
cd engine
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
cd engine
uv run python -m ebbifold.labs.riemann_app
```

This opens a local Python desktop window using Tkinter. No browser or external service is required. Choose a function, sampling method, rectangle count and rectangle to inspect. Make a prediction to reveal the estimate, exact area, error, and convergence table; the chart can be downloaded as SVG.

The exact-arithmetic implementation is in `engine/src/ebbifold/labs/riemann.py`. The lesson metadata uses the registry IDs `lab:e078:2.1:riemann-sums-python` and `competency:e078:2.1:riemann-sums`; official course alignment is unknown.

### Optional browser dashboard

The dashboard provides another way to browse lessons and review private practice. Open it from the repository root with the following command, then visit [the local dashboard](http://127.0.0.1:8765). Use Ctrl+C in the terminal to stop it.

```sh
uv run --locked --project engine python -m ebbifold.dashboard.api
```

## PyTorch and CUDA learning laboratories

The isolated PyTorch and CUDA workspaces live under [Intro to AI Engineering · tensor/autograd](subjects/artificial-intelligence/intro-to-ai-engineering/enrichment/tensor-autograd/README.md) and
[Computer Architecture · vector addition](subjects/systems/computer-architecture/enrichment/vector-addition/README.md). They are independent enrichment tracks linked to the
competency registry with official alignment explicitly unknown; they are not
official WGU assessments and are not part of the core engine dependency set.
Start with the CPU tensor/autograd exercise and the CUDA vector-addition CPU
reference, then follow the workspace README files for setup, diagnostics,
PyCharm interpreter selection, tests, and hardware-validation boundaries.

## Study content

[Calculus II study items](open-content/calculus/README.md) supplement the exercises under `subjects/`. The engine keeps its [synthetic review fixtures](engine/tests/fixtures/review-corpus/README.md) with its tests.

[Repository history](docs/history/README.md) records the upstream migration and retired content.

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
