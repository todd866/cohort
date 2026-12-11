# Partial fractions

**E078 §4.4 · Techniques of Integration.** Before starting, factor quadratics and integrate 1/(x + a).

Partial fractions represent one rational function as simpler fractions that agree when recombined. The decomposition is an algebra check before any integration. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.4, chapter PDF pp. 78–105.

**Worked example.** Combining 1/(x + 1) − 1/(x + 2) over a common denominator gives 1/((x + 1)(x + 2)). This gives a quick check away from the poles.

**On paper.** Decompose 1/((x + 1)(x + 3)), then integrate from 0 to 5. Estimate its sign from the original factors before evaluating. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Multiply both sides of your trial decomposition by the denominator.

<details>
<summary>Second hint, after another attempt</summary>

Try two x values that isolate the coefficients in the resulting polynomial identity.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the integral of that rational function from 0 to b for b ≥ 0. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.4-partial-fractions/julia
julia -i starter.jl
```

At `julia>` try `fraction_integral(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the logs have the same sign, recombine the derivative of your result and compare its numerator.

**Teach back.** Why is recombining fractions a more decisive check than matching one numerical value? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Replace the factors by x + 2 and x + 5. Determine which endpoints the antiderivative can cross. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
