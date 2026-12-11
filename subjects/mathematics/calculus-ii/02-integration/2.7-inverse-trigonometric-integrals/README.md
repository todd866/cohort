# Integrals resulting in inverse trigonometric functions

**E078 §2.7 · Integration.** Before starting, know the derivative of arctangent and angle measure in radians.

A reciprocal quadratic can integrate to an angle. Rescaling the input rescales both the denominator and the differential. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §2.7, chapter PDF pp. 189–208.

**Worked example.** The integral of 1/(1 + u²) from 0 to 1 is atan(1) − atan(0) = π/4. The answer is measured in radians.

**On paper.** Find the accumulated response of 1/(4 + x²) from 0 to 2√3. Predict what will happen if the upper limit changes sign. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Rewrite the denominator so that the squared term sits inside 1 + u².

<details>
<summary>Second hint, after another attempt</summary>

Use the derivative of your candidate to check its scale at zero.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the integral of 1/(4 + x²) from zero to real b, with angles in radians. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.7-inverse-trigonometric-integrals/julia
julia -i starter.jl
```

At `julia>` try `angle_response(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If a magnitude resembles 45 degrees, inspect angular units and the denominator’s scale.

**Teach back.** How can an even integrand yield an odd accumulation function? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Choose a substitution for the integral of 1/sqrt(9 − x²) from 0 to 3/2. Explain why its domain differs. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
