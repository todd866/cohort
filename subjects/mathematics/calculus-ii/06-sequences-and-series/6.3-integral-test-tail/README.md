# The divergence and integral tests

**E078 §6.3 · Sequences and Series.** Before starting, integrate a decreasing power and reason about improper integrals.

For a positive decreasing function, rectangles over the tail fit between two integrals. A term going to zero alone cannot decide whether the whole sum converges. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.3, chapter PDF pp. 72–96.

**Worked example.** For a series with terms 1/k², the tail after ten terms lies between the integrals starting at 11 and at 10, giving bounds 1/11 and 1/10.

**On paper.** For terms 1/k³, sketch rectangles after index n. Derive lower and upper bounds for the tail after the first three terms. State which hypotheses your sketch uses. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Label the first omitted index before placing an integral under its rectangle.

<details>
<summary>Second hint, after another attempt</summary>

Move one starting bound one unit left and compare areas.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (lower, upper) integral-test bounds on the omitted tail after n ≥ 1 terms of ∑1/k³ starting at k = 1. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.3-integral-test-tail/julia
julia -i starter.jl
```

At `julia>` try `tail_bounds(1)`. Once implemented, the small calibration case should give `(1/8,1/2)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the lower bound exceeds the upper bound, revisit which interval starts earlier.

**Teach back.** What would break if the interpolating function increased on the tail? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Derive analogous bounds for the tail of ∑1/k⁴ after five terms. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
