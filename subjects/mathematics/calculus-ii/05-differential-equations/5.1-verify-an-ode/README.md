# Basics of differential equations

**E078 §5.1 · Differential Equations.** Before starting, differentiate exponentials and evaluate an initial condition.

A solution to a differential equation must match the required rate along its curve. A residual subtracts the required rate from the derivative of the proposed solution. An initial condition then selects a particular curve. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §5.1, chapter PDF pp. 1–26.

**Worked example.** For y′ = 2y, y = 4exp(2t) has derivative 8exp(2t), which agrees everywhere. It also passes through y(0) = 4.

**On paper.** For y′ = 3y and y(0) = 1, consider y(t) = exp(kt). Find k on paper and compare derivative and predicted rate at t = 1/2. Explain why one numerical match alone is insufficient. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Evaluate the derivative and the right-hand side independently.

<details>
<summary>Second hint, after another attempt</summary>

After subtracting, identify a factor that can never be zero.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). At t = 1/2, return y′(t) − 3y(t) for the proposed function exp(kt), for real k. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/05-differential-equations/5.1-verify-an-ode/julia
julia -i starter.jl
```

At `julia>` try `rate_residual(0)`. Once implemented, the small calibration case should give `-3` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If every k returns zero, ensure you differentiated the proposed curve rather than substituting the desired ODE for its derivative.

**Teach back.** What must be checked separately after an equation residual vanishes? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Evaluate whether y(t) = c cos(t) satisfies y″ = −y and use y(0) = 2 to select c. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
