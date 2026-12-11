# Taylor and Maclaurin series

**E078 §7.3 · Power Series.** Before starting, evaluate derivatives and powers of displacement from a center.

Taylor coefficients use derivatives at one center divided by factorials. A Maclaurin expansion is centered at zero. The variable in a centered expansion measures distance from that center. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §7.3, chapter PDF pp. 54–86.

**Worked example.** For exp(x) at zero the quadratic polynomial is 1 + x + x²/2. At x = 1/2 this gives 13/8.

**On paper.** Derive the cubic Taylor polynomial of log(x) around x = 1. Predict its value at x = 1.25 and compare with log(1.25) only after committing the prediction. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Build a table of derivative values at x = 1, not at the evaluation point.

<details>
<summary>Second hint, after another attempt</summary>

Divide each derivative by the matching factorial and use the displacement from 1.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the cubic Taylor estimate of log(1 + h) centered at h = 0. Test small positive and negative h with h > −1. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/07-power-series/7.3-centered-taylor-polynomials/julia
julia -i starter.jl
```

At `julia>` try `log_cubic(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the approximation at h = 0 is nonzero, check the constant coefficient against log(1).

**Teach back.** How does the meaning of h differ from the original x? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Construct a quadratic Taylor approximation of sqrt(x) centered at 4 and compare symmetric displacements. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
