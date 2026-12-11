# Area and arc length in polar coordinates

**E078 §8.5 · Parametric Equations and Polar Coordinates.** Before starting, differentiate an exponential and recognize circular sectors.

A thin sector contributes area proportional to the square of its radius. Arc length also accounts for the change in radius as the angle moves. These produce different units. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §8.5, chapter PDF pp. 103–126.

**Worked example.** A constant-radius arc of radius 3 cm through 2 radians has length 6 cm. Its swept sector has area 9 cm².

**On paper.** For the spiral r(θ) = 2exp(θ), derive the swept area and arc length from angle zero to log(3/2). Predict how both change if the terminal radius doubles. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Write the area and arc-length integrands in separate columns.

<details>
<summary>Second hint, after another attempt</summary>

Evaluate dr/dθ before simplifying the square root in the length column.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (swept area, arc length) on this spiral over 0 ≤ θ ≤ alpha for 0 ≤ alpha ≤ π. Use radians. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/08-parametric-and-polar/8.5-polar-area-and-length/julia
julia -i starter.jl
```

At `julia>` try `spiral_geometry(0)`. Once implemented, the small calibration case should give `(0,0)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If both outputs have the same scale factor, check one is an area and the other a length.

**Teach back.** Where does radial motion enter the length calculation, and why does sector area use a different construction? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Scale the initial radius from 2 to 4 over the same angular range. Predict the two scaling factors without integrating again. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
