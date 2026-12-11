# Parametric equations

**E078 §8.1 · Parametric Equations and Polar Coordinates.** Before starting, plot ordered pairs and substitute into a quadratic.

A parameter traces an ordered journey. The pair (x(t), y(t)) gives one location and increasing t gives a direction that an unlabelled curve can hide. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §8.1, chapter PDF pp. 1–29.

**Worked example.** For x(t) = 2 + t and y(t) = 1 − t, t = 0 and t = 2 give (2, 1) and (4, −1). The arrow between them travels down and right.

**On paper.** Plot the points from x(t) = t² − 1 and y(t) = 2t at integer t between −2 and 2. Predict the direction through the turning point, then check the Julia plot. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Make the time column first and preserve its order as you plot.

<details>
<summary>Second hint, after another attempt</summary>

Check which coordinate reverses direction at t = 0.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (x(t), y(t)) for x(t) = t² − 1 and y(t) = 2t over −2 ≤ t ≤ 2. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/08-parametric-and-polar/8.1-plot-a-parametric-curve/julia
julia -i starter.jl
```

At `julia>` try `position(-1)`. Once implemented, the small calibration case should give `(0,-2)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the trace looks folded the wrong way, label the first coordinate horizontal and the second vertical.

After the focused checks pass, run `julia plot.jl` in this directory. Open the path it prints in your browser. Follow the polyline from its marked start to its finish and compare it with the arrows on your sketch.

**Teach back.** What information about travel disappears when you eliminate t? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Swap t for −t in the y-coordinate alone. Predict both the geometric trace and its direction. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
