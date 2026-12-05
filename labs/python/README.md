# Independent Python labs

This folder is an independent Python workspace. Open it directly in an IDE or
use Python 3.12+ from the command line; it does not import the ebbifold engine
or require its dependencies.

## E078 §2.1: Riemann sums

Start with a handwritten prediction, then implement the functions in
`exercises/calculus/ii/chapter-02/section-2.1/riemann-sums/starter.py` without opening the separate
`solutions/` directory. Run the deterministic exercise tests with:

```bash
python -m unittest discover -s tests -v
```

Tests for unfinished functions are reported as skipped until implemented.
Once a function no longer raises `NotImplementedError`, its tests execute
normally and fail on incorrect behavior.

Reveal hints only as needed and in order from `exercises/calculus/ii/chapter-02/section-2.1/riemann-sums/hints/`.
After passing the tests, return later to the delayed-review prompt below and
solve the unseen variation without consulting hints or a reference solution.
Finish with a teach-back explaining the partition, sample choice, and sum.
The exercise is independent practice; it does not run through the scheduler or
lesson runtime.
It is intended to complement the verified practice corpus in #32 and the
teach-back workflow in #41. Resources are linked through the canonical
registry's shared competency IDs (`../../curriculum/catalog-202607.json`).

For mastery mode, complete the prediction, implementation, tests, variation,
and teach-back without AI completion. If any assistance is used, copy
`attempt.example.json` to `.attempts/` and accurately record the assistance
level and help received. The private `.attempts/` directory is gitignored.

### Delayed-review prompt

On a later day, estimate the area under `f(x) = 1/x` on `[1, 3]` using four
midpoint rectangles. Predict the result before coding, then implement the
variation independently and explain how changing the number of partitions
would affect the estimate. This prompt intentionally does not include its
answer.

## Isolated enrichment workspaces

The base folder remains dependency-light. Heavier framework workspaces are
isolated with their own `pyproject.toml` and lockfile:

- `pytorch/` — CPU-first tensor/autograd learning environment for #49
- `cuda/` — Python-first Numba-CUDA vector-addition and benchmarking
  environment for #50

Open those directories directly when selecting a PyCharm interpreter. Their
dependencies are intentionally outside the core engine and outside this base
Python lab environment. GPU skips mean hardware execution was not validated;
they are not successful GPU results.

## Workspace layout

Exercises live under readable subject/course/chapter/section paths, for
example `exercises/calculus/ii/chapter-02/section-2.1/riemann-sums/`. The
registry (`../../curriculum/catalog-202607.json`) is the authoritative logical
hierarchy; these paths are for the learner's own code only. Institution course
codes stay in manifest metadata rather than directory names.

- `exercises/`: learner-owned starter code and graduated hints
- `tests/`: deterministic tests for the learner implementation and checks for
  the separately revealed reference implementation
- `solutions/`: reference implementations, not imported by the starter
- `.attempts/`: private local attempts and results; never commit this folder
