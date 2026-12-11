# Arc length of a curve and surface area

**E078 §3.4 · Applications of Integration.** Before starting, apply Pythagoras to a sloping segment and use circumference.

Arc length measures travel along a curve. Revolving that curve sweeps a surface whose small bands have a local circumference and a slant length. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §3.4, chapter PDF pp. 105–133.

**Worked example.** A cylindrical wall with radius 2 m and height 3 m unwraps to a rectangle 4π m by 3 m. Its lateral area is 12π m².

**On paper.** The ray y = 3x/4 extends from x = 0 to x = 6. Predict its slant length and the lateral surface area after revolving it about the x-axis. Omit the end disk. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Draw the right triangle before revolving the ray.

<details>
<summary>Second hint, after another attempt</summary>

Consider what changes linearly and quadratically when every length doubles.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (slant length, lateral area) for the same ray ending at x = h ≥ 0. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/03-applications-of-integration/3.4-arc-length-and-surface/julia
julia -i starter.jl
```

At `julia>` try `cone_geometry(0)`. Once implemented, the small calibration case should give `(0,0)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If both outputs double on doubling h, label the second quantity in square units.

**Teach back.** How is the slant length used in a surface calculation? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Try y = 5x/12 ending at x = 12. Compare the surface area with the area obtained by adding a base. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
