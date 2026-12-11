# Improper integrals

**E078 §4.7 · Techniques of Integration.** Before starting, take limits at infinity and find a power antiderivative.

An infinite upper bound is approached through finite cutoffs. Convergence asks whether those finite accumulations approach one finite number. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.7, chapter PDF pp. 133–167.

**Worked example.** The integral of exp(−x) from 0 to R is 1 − exp(−R). As R grows this approaches 1, although every finite cutoff misses a positive tail.

**On paper.** For the integral of x^(−3/2) from 1 to infinity, predict the finite accumulation at T = 9 and the missing tail. Then send T to infinity on paper. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Integrate up to a symbol first and defer the limit.

<details>
<summary>Second hint, after another attempt</summary>

Write the missing tail as the difference between the limit and the finite result.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the finite integral from 1 to T of x^(−3/2), T ≥ 1. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.7-improper-integrals/julia
julia -i starter.jl
```

At `julia>` try `cutoff_area(1)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the finite values plateau instantly, make sure the function still depends on the cutoff.

**Teach back.** What establishes convergence that three numerical values cannot establish? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Replace the power by −1, integrate from 1 to T, and decide whether the tail has a finite limit. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
