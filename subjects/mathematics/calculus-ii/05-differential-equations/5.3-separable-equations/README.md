# Separable equations

**E078 §5.3 · Differential Equations.** Before starting, find a reciprocal antiderivative and impose an initial value.

A separable equation can gather all state-dependent factors on one side and time-dependent factors on the other. Dividing by a state factor can exclude an equilibrium solution. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §5.3, chapter PDF pp. 60–82.

**Worked example.** For y′ = −y with y(0) = 2, integrating dy/y = −dt gives y = 2exp(−t). At t = 0 its derivative is −2, exactly the required rate.

**On paper.** Separate y′ = −2y² with y(0) = 1. Predict its first halving time and how a second halving compares. Check the model at several later times. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Write the differential relation before integrating.

<details>
<summary>Second hint, after another attempt</summary>

Substitute the initial time before solving for the final expression.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the solution value at t ≥ 0, keeping the initial condition and coefficient fixed. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/05-differential-equations/5.3-separable-equations/julia
julia -i starter.jl
```

At `julia>` try `concentration(0)`. Once implemented, the small calibration case should give `1` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If your prediction becomes negative at a positive time, check the sign from integrating y⁻².

**Teach back.** Which solution would division by y² have discarded? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Double the initial concentration and derive the first halving time anew. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
