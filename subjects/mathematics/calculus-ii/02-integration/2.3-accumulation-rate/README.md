# The Fundamental Theorem of Calculus

**E078 §2.3 · Integration.** Before starting, differentiate a polynomial and use the chain rule.

An accumulation function records what has entered up to a moving endpoint. Its instantaneous rate depends on both the integrand at that endpoint and how fast the endpoint moves. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §2.3, chapter PDF pp. 77–110.

**Worked example.** A pipe delivers a constant 5 L/min. If the stop time is u² minutes, total delivery is 5u² liters and its derivative with respect to u is 10u.

**On paper.** Define A(x) as the integral of 1 + t² from 0 to x². Predict A′(2) and its sign at −2. Give units if t measures seconds and the integrand liters per second. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Draw a short extension at the moving upper endpoint.

<details>
<summary>Second hint, after another attempt</summary>

Compare the changes in x and in x² over the same little step.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return A′(x) for a real x. Change x while keeping both the integrand and upper limit function fixed. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.3-accumulation-rate/julia
julia -i starter.jl
```

At `julia>` try `accumulation_rate(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If opposite inputs produce identical rates, check the rate of change of the upper endpoint.

**Teach back.** Why can two equal accumulated amounts have opposite derivatives? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Replace the upper endpoint with 1 − x² and the integrand with 2 + t. Predict the derivative at two symmetric points. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
