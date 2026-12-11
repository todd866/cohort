# Integration formulas and the net change theorem

**E078 §2.4 · Integration.** Before starting, read a signed rate and integrate powers of time.

A rate integral measures the change in a stock. An initial reading turns that change into a final reading. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §2.4, chapter PDF pp. 110–140.

**Worked example.** A reservoir begins with 40 L and loses 2 L/min for 3 min. It ends with 34 L. The integral of the rate alone is −6 L.

**On paper.** A tank begins with 7 L. Its net inflow is 4 − 2t liters per minute for the first 4 min. Predict the volume at 3 min and when its level starts falling. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Locate the time when inflow changes sign.

<details>
<summary>Second hint, after another attempt</summary>

Check which number should be returned at time zero.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the tank’s final liters for 0 ≤ T ≤ 4 minutes. Vary only the ending time. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.4-net-change/julia
julia -i starter.jl
```

At `julia>` try `tank_volume(0)`. Once implemented, the small calibration case should give `7` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If every result differs by the starting volume, put the initial reading into the balance.

**Teach back.** What does a decreasing positive level tell you about the sign of the rate? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Start with 12 L and a net inflow of 3 − t. Find two distinct times with equal levels and justify them. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
