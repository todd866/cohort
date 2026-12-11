# The definite integral

**E078 §2.2 · Integration.** Before starting, read a velocity graph with triangular regions and recall that reversing direction changes a displacement’s sign.

A definite integral totals signed contributions. A patch below the horizontal axis subtracts from the accumulated quantity. Think of walking out and then partly retracing your steps. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §2.2, chapter PDF pp. 39–77.

**Worked example.** A cart moves at +2 m/s for 3 s and at −1 m/s for 4 s. It travels 10 m in all and finishes 2 m ahead of its start.

**On paper.** For v(t) = t − 1 m/s, shade the positive and negative regions from time 0 to 3 s. Predict displacement and distance separately. Change only the ending time to 4 s. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Draw the velocity zero before counting triangle areas.

<details>
<summary>Second hint, after another attempt</summary>

Label each triangular patch forwards or backwards, then compute its signed contribution.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the signed displacement in meters from 0 to T for that velocity. Use T ≥ 0 seconds. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.2-signed-area/julia
julia -i starter.jl
```

At `julia>` try `displacement(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. A distance and displacement that always agree suggest that a negative patch lost its sign. Recompute just that patch.

**Teach back.** When can the cart have returned to its start after traveling a nonzero distance? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Use v(t) = 2 − t over 0 to 5 s. Predict displacement, distance and the ending time of a return. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
