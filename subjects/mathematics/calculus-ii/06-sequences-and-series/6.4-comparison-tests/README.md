# Comparison tests

**E078 §6.4 · Sequences and Series.** Before starting, compare positive quantities and know the p-series criterion.

Limit comparison asks whether positive terms eventually differ by a fixed positive factor. That factor transfers the convergence behavior of a familiar series. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.4, chapter PDF pp. 96–119.

**Worked example.** Comparing 5/(n² + 1) with 1/n² gives the ratio 5n²/(n² + 1), tending to 5. Both sums therefore converge.

**On paper.** Compare (3n + 1)/(n³ + 2) to 1/n². Predict a ratio at n = 3, derive its limit, and decide the original series’ convergence. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Identify the leading power in each part of the original term.

<details>
<summary>Second hint, after another attempt</summary>

Write which series is in the denominator before taking a ratio.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return original term divided by 1/n² at positive integer n, with the numerator and denominator above. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.4-comparison-tests/julia
julia -i starter.jl
```

At `julia>` try `comparison_ratio(1)`. Once implemented, the small calibration case should give `4/3` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If your numerical ratio approaches 1/3, check the declared numerator and denominator order.

**Teach back.** Why does a positive finite ratio matter when comparing two series? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Use limit comparison on (n² + 1)/(2n³ + 7) and choose your own comparison series. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
