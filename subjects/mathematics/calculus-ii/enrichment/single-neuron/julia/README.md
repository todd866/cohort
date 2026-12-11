# A passive membrane step in Julia

Start in the [topic](../README.md) for your paper prediction. The [first Julia session](../../../../../../docs/toolchains/julia.md) introduces the shell and REPL. From the repository root:

```sh
cd subjects/mathematics/calculus-ii/enrichment/single-neuron/julia
julia --project=.
```

At `julia>` enter `include("src/MembraneStep.jl")`, then `using .MembraneStep`. Call `passive_step(-55, -65, 10, 1)`; an untouched starter returns `missing`. Edit [src/MembraneStep.jl](src/MembraneStep.jl) after your paper work and leave the REPL with `exit()`. Run `julia --project=. test/runtests.jl` from this directory. A “Broken” count labels skipped, unfinished checks. Incorrect implemented answers fail. Return to the shared topic with your observation.

Original guide, examples and new Julia scaffolding by OpenAI Codex, 2026-12-09. The learner supplies the derivation, implementation and interpretation.
