# Moments and centers of mass

**E078 §3.6 · Applications of Integration.** Before starting, locate a weighted average and integrate a polynomial.

The first moment weights each bit of mass by its position. Dividing the total moment by total mass locates the balancing point. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §3.6, chapter PDF pp. 161–194.

**Worked example.** Put 1 kg at x = 0 and 3 kg at x = 4 m. Their total moment about zero is 12 kg·m and the balance point is 3 m.

**On paper.** A rod runs from 0 to L meters with linear density 1 + x kg/m (x in meters). Predict which half contains its balance point at L = 3, then find the location. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Write the mass of a tiny segment before taking its moment.

<details>
<summary>Second hint, after another attempt</summary>

Check whether the numerator in your fraction has a factor for distance.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the rod’s center coordinate in meters for L > 0 with the density fixed. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/03-applications-of-integration/3.6-mass-and-first-moment/julia
julia -i starter.jl
```

At `julia>` try `balance_point(1)`. Once implemented, the small calibration case should give `5/9` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the location is outside the rod, label the units of the numerator and denominator.

**Teach back.** What part of the computation changes if all densities are multiplied by two? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Use density 4 − x on a 3 m rod. Predict the direction the balance point shifts from the midpoint. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
