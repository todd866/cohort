# Working with Taylor series

**E078 §7.4 · Power Series.** Before starting, compute factorials and use the alternating remainder bound.

A truncated Taylor series needs an error statement to support a numerical decision. For decreasing alternating magnitudes, the next omitted term gives a usable guaranteed bound. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §7.4, chapter PDF pp. 86–124.

**Worked example.** For sin(x) at x = 1/2, replacing sin(x) by x makes an error at most (1/2)³/3! = 1/48 by the alternating expansion.

**On paper.** Approximate exp(−1/2) with its Maclaurin polynomial. Predict the smallest degree guaranteeing error below 0.0001 and justify the bound before computing any decimal error. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Write the first omitted power next to the last retained power.

<details>
<summary>Second hint, after another attempt</summary>

Check that the term magnitudes decrease from your truncation point onward.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the next-term absolute error bound for exp(−1/2) after degrees 0 through degree, for integer degree from 0 to 12. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/07-power-series/7.4-taylor-error-budget/julia
julia -i starter.jl
```

At `julia>` try `omitted_bound(0)`. Once implemented, the small calibration case should give `0.5` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If degree zero produces bound 1, inspect the index of the first omitted term.

**Teach back.** Why can an observed error be smaller than a valid guarantee? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Move the evaluation point to −3/4 and find the first degree guaranteeing error below 0.001. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
