# Calculus of parametric curves

**E078 §8.3 · Parametric Equations and Polar Coordinates.** Before starting, differentiate with respect to a parameter and divide rates.

A parametric tangent compares vertical motion to horizontal motion. A zero horizontal rate requires a separate tangent check before dividing. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §8.3, chapter PDF pp. 31–68.

**Worked example.** For (x, y) = (2t, 3t²), at t = 1 the coordinate rates are 2 and 6. The slope in the plane is 3.

**On paper.** For (x, y) = (t², t³ − 3t), predict the slopes at t = 1/2 and −1/2. Sketch what happens at t = 0 instead of dividing there. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Differentiate the two coordinates separately.

<details>
<summary>Second hint, after another attempt</summary>

Check whether the horizontal or vertical rate belongs in the denominator.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return dy/dx on the given curve for real t ≠ 0. Discuss t = 0 separately on paper. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/08-parametric-and-polar/8.3-parametric-tangents/julia
julia -i starter.jl
```

At `julia>` try `tangent_slope(1)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the positive and negative test slopes coincide away from zero, inspect the horizontal derivative.

**Teach back.** Why can different visits to the same horizontal coordinate produce different tangents? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Use (t², t³ + t) and decide whether a horizontal tangent exists. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
