# Numerical integration

**E078 §4.5 · Techniques of Integration.** Before starting, compute rectangle areas and integrate x² exactly.

A trapezoid joins two endpoint heights with a straight line. The signed error compares the area under those segments with the integral. Refining the partition shortens each segment. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.5, chapter PDF pp. 105–131.

**Worked example.** On a straight ramp rising from 2 to 8 across width 3, one trapezoid has area 3(2 + 8)/2 = 15. The sloping top coincides with the ramp.

**On paper.** Draw two trapezoids for x² on [0, 2]. Predict the sign and size of the error at n = 2, then predict what doubling n will do. Check n = 8 last. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Compare a chord with the curve inside its strip.

<details>
<summary>Second hint, after another attempt</summary>

Count how often each interior sample contributes to adjacent trapezoids.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return composite trapezoid estimate minus the exact integral 8/3 for positive integer n equal intervals. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.5-trapezoid-refinement/julia
julia -i starter.jl
```

At `julia>` try `trapezoid_error(1)`. Once implemented, the small calibration case should give `4/3` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If refinement gives the opposite sign, draw the chord on one convex strip and check your subtraction order.

**Teach back.** Why is the error ratio more informative than two rounded estimates here? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Replace the integrand with 4 − x² on [0, 2]. Predict what will reverse before recomputing. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
