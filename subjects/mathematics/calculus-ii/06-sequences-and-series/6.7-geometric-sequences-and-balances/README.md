# Sequences and Series Skill Shop

**E078 §6.7 · Sequences and Series.** Before starting, compute a geometric term and a finite geometric sum.

The multiplier controls whether a geometric term shrinks, reverses sign or grows. A term sequence can converge even when its series fails to have a finite sum. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.7, chapter PDF pp. 169–173.

**Worked example.** With ratio 1/3 and first term 1, the first three terms total 13/9 and the next term is 1/27. Those two outputs answer distinct questions.

**On paper.** Draw four terms starting at 1 with ratio −1/2. Predict their sum and the following term. Repeat mentally with ratios −1 and +1, then compare the long-run behavior. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Write the powers with exponents beginning at zero.

<details>
<summary>Second hint, after another attempt</summary>

At q = 1 go back to the finite list rather than dividing by a vanishing denominator.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). For real ratio q return (fifth term, sum of the first four terms) of the sequence beginning with 1. Choose a new ratio before testing. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.7-geometric-sequences-and-balances/julia
julia -i starter.jl
```

At `julia>` try `four_step_report(0)`. Once implemented, the small calibration case should give `(0,1)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the q = 1 case is undefined, use its four actual terms as a check.

**Teach back.** Give a ratio for which the terms converge but the series diverges. Explain why. Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Try q = −3/2. Predict what happens to the even- and odd-indexed partial balances separately. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
