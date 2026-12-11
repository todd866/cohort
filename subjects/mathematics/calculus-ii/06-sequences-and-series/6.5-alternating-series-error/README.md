# Alternating series

**E078 §6.5 · Sequences and Series.** Before starting, track an alternating sign and compare neighboring magnitudes.

For alternating, decreasing term magnitudes tending to zero, the next omitted magnitude bounds the error after a partial sum. The bound is a maximum possible error. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.5, chapter PDF pp. 119–141.

**Worked example.** For 1 − 1/2 + 1/3 − 1/4 + …, stopping after two terms gives 1/2 with an error no larger than 1/3.

**On paper.** For 1 − 1/3 + 1/5 − 1/7 + …, compute the fourth partial sum and predict which side of the limiting sum it falls on. Bound its error. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

List the denominator at the first omitted index.

<details>
<summary>Second hint, after another attempt</summary>

Use the sign for direction and the magnitude for the bound.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (partial sum, next-term error bound) for the first n ≥ 1 terms of the alternating reciprocals of odd positive integers. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.5-alternating-series-error/julia
julia -i starter.jl
```

At `julia>` try `alternating_report(1)`. Once implemented, the small calibration case should give `(1,1/3)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the error bound is negative or uses a term already included, label the next omitted term explicitly.

**Teach back.** What property of the term magnitudes supports the bound? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Use the alternating reciprocals of squared odd numbers. Find the fewest terms that guarantee error below 0.01. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
