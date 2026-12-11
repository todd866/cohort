# The logistic equation

**E078 §5.4 · Differential Equations.** Before starting, multiply a rate by a population and interpret an equilibrium.

Logistic growth combines an intrinsic growth rate with the fraction of carrying capacity still available. A population above capacity can have a negative rate. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §5.4, chapter PDF pp. 82–109.

**Worked example.** A population of 2 in a habitat of capacity 8 with intrinsic rate 1 per hour has rate 1 × 2 × (1 − 2/8) = 1.5 individuals per hour.

**On paper.** Use carrying capacity 12 and intrinsic rate 0.5 per hour. Sketch growth rate against population. Predict the most rapidly growing population and explain what happens above capacity. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Label the two populations at which the rate vanishes.

<details>
<summary>Second hint, after another attempt</summary>

Check the sign of the unused-capacity factor above the upper equilibrium.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return instantaneous growth in individuals per hour with those fixed parameters for nonnegative population. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/05-differential-equations/5.4-logistic-growth/julia
julia -i starter.jl
```

At `julia>` try `growth_rate(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the rate grows without limit, examine the factor that measures the remaining capacity.

**Teach back.** Why can the fastest growth occur before the largest sustainable population? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Increase capacity to 20 and halve the intrinsic rate. Predict both the peak’s location and its height. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
