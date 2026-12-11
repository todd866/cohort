# Integrals involving exponential and logarithmic functions

**E078 §2.6 · Integration.** Before starting, recognize the derivatives of exp(x) and log(x).

A reciprocal accumulates logarithmically. When the denominator changes at a constant rate, the antiderivative must compensate for that rate. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §2.6, chapter PDF pp. 165–189.

**Worked example.** The integral of 3 exp(3t) from 0 to log(2)/3 equals 2 − 1 = 1. Differentiating exp(3t) recovers the scale factor.

**On paper.** A sensor’s sensitivity is 1/(2x + 1). Predict the sign and approximate size of its accumulated response between x = 1 and 7. Derive it, then compare a different upper endpoint. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Match the denominator to the inside of a logarithm.

<details>
<summary>Second hint, after another attempt</summary>

Differentiate your proposed antiderivative before evaluating endpoints.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the integral of 1/(2x + 1) from 1 to b for b ≥ 1. Julia log is the natural logarithm. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.6-logarithmic-accumulation/julia
julia -i starter.jl
```

At `julia>` try `integrated_sensitivity(1)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If all values are twice the expected amount, differentiate the inner linear expression again.

**Teach back.** Why does doubling the interval fail to double the accumulated response? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Change the sensitivity to 1/(3x − 1) and integrate from 1 to 5. Identify its allowed domain. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
