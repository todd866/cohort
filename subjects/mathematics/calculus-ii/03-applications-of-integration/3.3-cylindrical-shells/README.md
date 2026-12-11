# Volumes of revolution: Cylindrical shells

**E078 §3.3 · Applications of Integration.** Before starting, read height from a graph and use circumference.

Spinning a vertical strip about the y-axis sweeps a shell. Its circumference, height and small thickness each contribute a length factor to its volume. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §3.3, chapter PDF pp. 76–105.

**Worked example.** A thin coating of thickness 0.1 cm at radius 2 cm and height 5 cm adds about (4π)(5)(0.1) = 2π cm³. The approximation uses the inner circumference throughout the coating.

**On paper.** Rotate the area below y = 3 − x between 0 and R around the y-axis. Sketch the shell at x = 1 and derive the volume for R = 2. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Locate the rotation axis before labelling radius.

<details>
<summary>Second hint, after another attempt</summary>

Write the height and the radius beside different edges of the strip.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the volume of this solid for 0 ≤ R ≤ 3. Change only the outer radius. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/03-applications-of-integration/3.3-cylindrical-shells/julia
julia -i starter.jl
```

At `julia>` try `shell_volume(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the outermost shell at R = 3 adds appreciable volume per unit thickness, inspect its height.

**Teach back.** What explains the small added volume near either end of the radius range? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Keep the same triangle but rotate it about x = −1. Label the two changed and unchanged shell dimensions. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
