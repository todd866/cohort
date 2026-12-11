# Determining volumes by slicing

**E078 §3.2 · Applications of Integration.** Before starting, find the areas of circles and annuli and integrate powers.

A washer is the cross-section left after a bore removes the inner disk. Add thin washer volumes along the axis of rotation. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §3.2, chapter PDF pp. 35–76.

**Worked example.** A tube with outer radius 3 cm, inner radius 1 cm and length 2 cm has volume (9π − π) × 2 = 16π cm³.

**On paper.** Rotate the region between y = 1 and y = 1 + x over 0 ≤ x ≤ 2 about the x-axis. Draw the end washer and derive the solid’s volume. Change only the length to 3. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

At one x, draw both radii from the rotation axis.

<details>
<summary>Second hint, after another attempt</summary>

Square each radius separately when finding the area of the material.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the volume in cubic units for those two boundaries on 0 ≤ x ≤ h, h ≥ 0. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/03-applications-of-integration/3.2-volumes-by-slicing/julia
julia -i starter.jl
```

At `julia>` try `washer_volume(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. For a zero-volume or cylinder-shaped result, draw the cross-section halfway down the solid.

**Teach back.** How does the expanding outside boundary appear in each washer? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Move the rotation axis down to y = −1 and keep h = 2. Predict whether the bore removes more or less volume than before. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
