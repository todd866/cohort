# Areas between curves

**E078 §3.1 · Applications of Integration.** Before starting, sketch x and x² and solve an intersection.

Vertical slices measure the gap between two graphs. When the graphs exchange order, the distance between them stays positive even though their signed difference changes sign. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §3.1, chapter PDF pp. 1–35.

**Worked example.** Between y = 3 and y = 1 on a horizontal span of 4, every strip is 2 high. The enclosed area is 8 square units.

**On paper.** Sketch y = x and y = x² from 0 to 3/2. Mark where their order swaps. Predict and compute the total area, then change the right boundary to 2. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Find every intersection inside your chosen interval.

<details>
<summary>Second hint, after another attempt</summary>

Choose a test point in each span before picking the upper graph.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the geometric area between x and x² over 0 ≤ x ≤ b, for b ≥ 0. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/03-applications-of-integration/3.1-areas-between-curves/julia
julia -i starter.jl
```

At `julia>` try `gap_area(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If an extended right boundary reduces the total area, check which curve sits above the other after the crossing.

**Teach back.** Why can one signed integral hide some of the enclosed area? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Find the area between y = x² and y = 4 across −3 ≤ x ≤ 3. Mark every change of order. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
