# Julia variant — E078 section 2.1 Riemann sums

After making your prediction in the [shared lesson](../README.md), follow [your first Julia session](../../../../../../docs/toolchains/julia.md) for setup, an example and the focused check.

Same mathematics as the Python pilot in Julia. Indices are 1-based here:
`sample_point(a, b, n, index, method)` takes `index` in `1:n`.

## Run

```
julia --project=. test/runtests.jl
```

from this directory. Unimplemented stubs skip; wrong implementations fail.
Hints live in `hints/level-{1,2,3}.md`. After the first experiment continue to [refinement and error](refinement.md) and the [three-step Julia progression](../../../JULIA-PROGRESSION.md).
