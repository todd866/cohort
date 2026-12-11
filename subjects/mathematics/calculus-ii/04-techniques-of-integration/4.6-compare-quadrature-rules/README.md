# Numerical Integration Skill Shop

**E078 §4.6 · Techniques of Integration.** Before starting, run the trapezoid-refinement experiment and evaluate a cubic.

Different rules fit different shapes locally. Midpoint samples one height in each strip. Simpson’s rule combines endpoints and midpoints across pairs of equal intervals. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.6, chapter PDF pp. 131–133.

**Worked example.** For a constant rate of 6 across a duration of 2, midpoint and Simpson both give 12 units. This is a simple calibration before trying a curved graph.

**On paper.** For x³ on [0, 2], sketch the midpoint rectangles and estimate their signed error. Compare the midpoint and Simpson estimates at n = 6 equal intervals, then change n alone. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Make separate rows for boundary samples and samples halfway between boundaries.

<details>
<summary>Second hint, after another attempt</summary>

Group adjacent subintervals into pairs before assigning Simpson weights.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return (composite midpoint estimate, composite Simpson estimate) for x³ on [0, 2]. Accept positive even n. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.6-compare-quadrature-rules/julia
julia -i starter.jl
```

At `julia>` try `two_estimates(2)`. Once implemented, the small calibration case should give `(3.5,4)` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If both numbers drift on this cubic, check the alternating Simpson weights and total interval length.

**Teach back.** Why does an observed exact answer for one curve fail to establish exactness for every curve? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Try x⁴ on [0, 2]. Predict whether Simpson will still match the analytic integral at n = 2. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
