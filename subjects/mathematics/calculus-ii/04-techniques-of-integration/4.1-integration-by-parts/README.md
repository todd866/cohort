# Integration by parts

**E078 §4.1 · Techniques of Integration.** Before starting, differentiate a product and integrate exponentials.

Integration by parts lets one factor become simpler by differentiation while the other is integrated. Endpoint terms matter for a definite integral. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.1, chapter PDF pp. 1–26.

**Worked example.** For the integral of x cos(x) from 0 to π/2, the product x sin(x) contributes π/2 at the endpoints and the remaining integral of sin(x) contributes 1. The result is π/2 − 1.

**On paper.** Derive the integral of x exp(−x) from 0 to b. Predict the value and sign at b = 2, then explain how your result changes when b grows. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Which factor loses complexity when differentiated?

<details>
<summary>Second hint, after another attempt</summary>

Write the entire boundary term at both endpoints, including x = 0.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return this accumulated response for b ≥ 0. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.1-integration-by-parts/julia
julia -i starter.jl
```

At `julia>` try `weighted_decay(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. A negative result conflicts with the integrand on this interval. Inspect the sign on the exponential antiderivative.

**Teach back.** Why did integration by parts leave a simpler integral? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Try the integral of x² exp(−x) from 0 to 1. Predict how many product-rule reversals are needed. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
