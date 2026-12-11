# Properties of power series

**E078 §7.2 · Power Series.** Before starting, differentiate polynomials and recognize the geometric series.

Within its open interval of convergence a power series may be differentiated term by term. A finite derivative approximation is the derivative of the retained polynomial. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §7.2, chapter PDF pp. 25–54.

**Worked example.** The first three terms 1 + u + u² give derivative 1 + 2u. At u = 1/4 this finite derivative is 3/2.

**On paper.** Use the four terms 1 + x + x² + x³ from the expansion of 1/(1 − x). Predict their derivative at x = 1/4 and compare it with the derivative of the full function there. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Write the derivative of each retained term once.

<details>
<summary>Second hint, after another attempt</summary>

Compare degrees before and after differentiation.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the derivative of that four-term polynomial at real x. Compare with the infinite-series function only for abs(x) < 1. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/07-power-series/7.2-differentiate-a-series/julia
julia -i starter.jl
```

At `julia>` try `slope_polynomial(0)`. Once implemented, the small calibration case should give `1` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the output at zero vanishes, find the original term whose derivative is constant.

**Teach back.** Why does a polynomial value at x = 1 fail to extend the infinite-series argument to that point? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Integrate those same four terms from zero to x and examine the approximation at x = −1/3. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
