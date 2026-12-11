# Sequences

**E078 §6.1 · Sequences and Series.** Before starting, substitute positive integer indices into a fraction.

A sequence assigns a single value to each index. Its limit describes where terms settle as the index grows. A finite table suggests a limit and an algebraic bound can justify it. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.1, chapter PDF pp. 1–38.

**Worked example.** For bₙ = 4 + 2/n, the first and fourth terms are 6 and 4.5. Their distances to 4 are 2 and 0.5.

**On paper.** For aₙ = (2n + 3)/(n + 1), predict which side of 2 the terms occupy. Compute the tenth term and determine how large n must be for an error below 0.01. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Subtract the proposed limit before estimating the error.

<details>
<summary>Second hint, after another attempt</summary>

Solve the strict error inequality and check the boundary integer.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return aₙ for positive integer n. Vary only the index. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.1-sequence-terms/julia
julia -i starter.jl
```

At `julia>` try `sequence_term(1)`. Once implemented, the small calibration case should give `2.5` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If early terms are already 2, check whether the implementation rounds before division.

**Teach back.** Why can a sequence approach a number without ever taking that value? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Study (3n − 2)/(n + 2). Predict its limiting side and prove a 0.02 error threshold. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
