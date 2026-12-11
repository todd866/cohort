# Polar coordinates

**E078 §8.4 · Parametric Equations and Polar Coordinates.** Before starting, locate angles on the unit circle and interpret horizontal and vertical projections.

A polar pair specifies a heading and a directed distance. A negative radius reverses the displacement along the same line, allowing multiple descriptions of one point. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §8.4, chapter PDF pp. 68–103.

**Worked example.** At heading π/2 and radius 3 the point is (0, 3). Following the same heading with radius −3 reaches (0, −3).

**On paper.** Fix r = −2 and sketch the point at θ = π/3. Predict the Cartesian signs first. Find a positive radius and a heading that describe the same point. Check both Cartesian coordinates. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Draw the directed line before moving along it.

<details>
<summary>Second hint, after another attempt</summary>

Compare your point to the one at the opposite heading with positive radius.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return Cartesian (x, y) for fixed signed radius −2 and real angle theta in radians. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/08-parametric-and-polar/8.4-signed-polar-coordinates/julia
julia -i starter.jl
```

At `julia>` try `cartesian_point(0)`. Once implemented, the small calibration case should give `(-2,0)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If a point appears in the opposite quadrant, account for the sign of its directed radius.

**Teach back.** Which two different changes to a polar pair leave the plotted point fixed? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Represent the point (−√3, 1) twice, once with negative radius. Explain the two angles. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
