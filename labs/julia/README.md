# Julia lab workspace

Julia exercises are optional variants, not prerequisites for the E078 Python
pilot. Each exercise is a standalone Julia project (`Project.toml`) with its
own starter, test runner, graduated hints, and learner-owned implementation.

## Quickstart

```
cd labs/julia/exercises/calculus/ii/chapter-02/section-2.1/riemann-sums
julia --project=. test/runtests.jl
```

Unimplemented stubs report as skips; wrong implementations fail the testset.
Implement `src/RiemannSums.jl` yourself — hints in `hints/` reveal one level
at a time. Note indices are 1-based in the Julia variant.

## Tooling

- juliaup-managed Julia (verified with 1.13).
- JetBrains IDEs: the Julia plugin for IntelliJ-family IDEs provides project
  awareness; run configurations target `test/runtests.jl`.
