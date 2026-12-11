# Creating Parametric Metrics Skill Shop

**E078 §8.2 · Parametric Equations and Polar Coordinates.** Before starting, recall the unit circle and how coordinate shifts move its center.

Two input functions and an interval can specify the shape, start and travel direction of an entire path. A few sample landmarks separate these requirements. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §8.2, chapter PDF pp. 29–31.

**Worked example.** The path (1 + cos(t), sin(t)) starts at (2, 0) and reaches (1, 1) after a quarter-turn. Its center is (1, 0).

**On paper.** Design an ellipse centered at (−2, 1) with horizontal semiaxis 3 and vertical semiaxis 2. Start at the leftmost point and first move upwards. Advance by the ordinary angle parameter from 0 to 2π and label four landmarks. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Mark the center and four extreme points before choosing functions.

<details>
<summary>Second hint, after another attempt</summary>

Check the first small positive angle to settle the signs.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (horizontal coordinate, vertical coordinate) after t radians of the uniformly advancing angle parameter on that prescribed ellipse, 0 ≤ t ≤ 2π. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/08-parametric-and-polar/8.2-design-a-parametrization/julia
julia -i starter.jl
```

At `julia>` try `ellipse_position(0)`. Once implemented, the small calibration case should give `(-5,1)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the landmarks match in reverse order, check which direction the vertical coordinate initially moves.

**Teach back.** How would changing the interval alter the visible arc without changing a coordinate rule? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Keep the same ellipse and start at the top, moving right. Derive a fresh pair of functions. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
