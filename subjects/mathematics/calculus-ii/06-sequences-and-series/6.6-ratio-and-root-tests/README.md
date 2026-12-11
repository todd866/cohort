# Ratio and root tests

**E078 §6.6 · Sequences and Series.** Before starting, simplify powers and take limits of ratios.

The ratio test compares neighboring term magnitudes. The root test measures per-factor growth across an entire term. A limiting test value equal to one leaves the decision open. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.6, chapter PDF pp. 141–169.

**Worked example.** For bₙ = (2/5)ⁿ, both the consecutive ratio and the nth root equal 2/5, so the positive series converges.

**On paper.** Use aₙ = n²/3ⁿ. Find the ratio at n = 5 and its limit. Compare this with the nth-root approach and decide convergence. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Keep n and n + 1 in separate lines before dividing.

<details>
<summary>Second hint, after another attempt</summary>

Cancel common powers before evaluating for large n.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return aₙ₊₁/aₙ for n ≥ 1. Keep the exponential base fixed. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.6-ratio-and-root-tests/julia
julia -i starter.jl
```

At `julia>` try `successive_ratio(1)`. Once implemented, the small calibration case should give `4/3` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the numerical result goes to zero, check whether you returned a term rather than a ratio.

**Teach back.** Why can an early ratio above one coexist with a convergent series? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Apply a root test to ((2 + 1/n)/4)ⁿ. Explain why that test is convenient. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
