# Your first Julia session

Start with your paper prediction from the [Riemann sums lesson](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/README.md). Install Julia 1.x and open a terminal in the repository root.

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/julia
julia --version
julia --project=.
```

The read–eval–print loop (REPL) reads an expression, evaluates it, prints the result, and waits for another. Julia typically compiles a method for the types it receives as needed. The first call can therefore take longer than later calls. [Julia 1.x manual, Getting Started](https://docs.julialang.org/en/v1/manual/getting-started/) and [Performance Tips, compiling code](https://docs.julialang.org/en/v1/manual/performance-tips/#Measure-performance-with-@time-and-pay-attention-to-memory-allocation) (accessed 2026-12-09).

At `julia>`, enter each expression on its own line. The lines below the prompts show expected output.

```julia-repl
julia> 2^3
8

julia> include("src/RiemannSums.jl")
Main.RiemannSums

julia> using .RiemannSums

julia> isdefined(RiemannSums, :partition_width)
true
```

Press `?` at an empty prompt and enter `RiemannSums.sample_point` to see its contract. Press Backspace at an empty help prompt to return to `julia>`. Enter `exit()` to leave. If `include` says it cannot open the file, run `pwd()` and return to the directory containing `Project.toml` and `src/`.

Open [src/RiemannSums.jl](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/julia/src/RiemannSums.jl). After saving your changes, use a fresh terminal in the same project directory to run the file and focused checks.

```sh
julia --project=. src/RiemannSums.jl
julia --project=. test/runtests.jl
```

The file defines a module and exits quietly. The harness checks that the module loads, counts untouched functions as skipped (“Broken” in Julia's test summary), and fails on incorrect results. After implementing one case, rerun the same command and watch its assertion move into the passing count.

First-session instructions and sample commands by OpenAI Codex, 2026-12-09. You own the exercise implementation and explanation.
