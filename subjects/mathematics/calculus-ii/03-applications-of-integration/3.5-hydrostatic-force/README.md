# Physical applications

**E078 §3.5 · Applications of Integration.** Before starting, convert pressure times area to force and integrate a linear rate.

A submerged surface feels greater pressure lower down. A horizontal strip has almost constant pressure, so each strip contributes pressure times strip area. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §3.5, chapter PDF pp. 133–161.

**Worked example.** An independent calibration gives uniform pressure 4 kN/m² over a small 1.5 m² panel. That pressure produces 6 kN of force.

**On paper.** A vertical panel is 2 m wide, with its top at the water surface. Assume gauge pressure 10y kN/m² at depth y meters. Predict the force to 2 m depth and the effect of doubling depth. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Draw a horizontal strip and label its width and thickness.

<details>
<summary>Second hint, after another attempt</summary>

Compare the pressure where the strip starts and where the entire panel ends.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the horizontal force in kN on the 2 m wide panel extending from depth zero to h ≥ 0 meters. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/03-applications-of-integration/3.5-hydrostatic-force/julia
julia -i starter.jl
```

At `julia>` try `panel_force(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If your estimate uses bottom pressure everywhere, compute the top and bottom strip forces separately.

**Teach back.** Why can a bigger depth affect both the area and the average pressure? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Keep a 2 m tall, 2 m wide panel and lower its top 1 m below the surface. Predict the force increment. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
