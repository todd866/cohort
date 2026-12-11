# Direction fields and numerical methods

**E078 §5.2 · Differential Equations.** Before starting, read a derivative as a local rate and take equal time steps.

A direction field gives the slope at each state. One Euler step follows that slope for a short time and then samples a new slope at the updated state. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §5.2, chapter PDF pp. 26–60.

**Worked example.** A state starts at 3 with instantaneous slope −2. A step of length 0.25 predicts 3 − 2(0.25) = 2.5. Future slopes must be recomputed.

**On paper.** For y′ = 1 − y and y(0) = 0, sketch the slopes at y = 0, 1/2 and 1. Hand-step to time 1 with n = 3 equal steps and predict the effect of using n = 6. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Make columns for time, starting state, slope and new state.

<details>
<summary>Second hint, after another attempt</summary>

Check that each row’s starting state is the preceding row’s result.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the explicit Euler approximation to y(1) using n positive integer equal steps. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/05-differential-equations/5.2-euler-steps/julia
julia -i starter.jl
```

At `julia>` try `euler_endpoint(1)`. Once implemented, the small calibration case should give `1` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If changing n leaves the output fixed, inspect which state you use to evaluate later slopes.

**Teach back.** What does the slope field suggest as the state approaches 1? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Use y′ = 2 − y with initial y = 1/2. Predict which way the two-step endpoint moves. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
