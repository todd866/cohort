# Two-outcome experiment in Julia

Start in the [topic](../README.md) for your paper prediction. The [first Julia session](../../../../../../docs/toolchains/julia.md) introduces the shell and REPL. From the repository root:

```sh
cd subjects/mathematics/probability/enrichment/behavioral-risk/julia
julia --project=.
```

At `julia>` enter `include("src/NetPayout.jl")`, then `using .NetPayout`. Call `net_payout(0.5, 3, -1)`; an untouched starter returns `missing`. Edit [src/NetPayout.jl](src/NetPayout.jl) after your paper work and leave the REPL with `exit()`. Run `julia --project=. test/runtests.jl` from this directory. A “Broken” count labels skipped, unfinished checks. Incorrect implemented answers fail. Return to the shared topic with your observation.

Original guide, examples and new Julia scaffolding by OpenAI Codex, 2026-12-09. The learner supplies the derivation, implementation and interpretation.
