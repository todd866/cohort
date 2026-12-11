# Substitution

**E078 §2.5 · Integration.** Before starting, apply the chain rule and evaluate powers at endpoints.

Substitution changes the quantity used to measure progress through an integral. The differential accounts for how quickly that new quantity changes. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §2.5, chapter PDF pp. 140–165.

**Worked example.** For the integral of 6t(1 + 3t²) from 0 to 1, u = 1 + 3t² changes the endpoints to 1 and 4. The integral of u from 1 to 4 is 15/2.

**On paper.** Estimate the sign and size of the integral of 2s/(1 + s²)² from 0 to 2. Then evaluate it with a substitution. Repeat with only the upper endpoint changed. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Circle the expression repeated inside the denominator.

<details>
<summary>Second hint, after another attempt</summary>

On a separate line write the transformed bounds in the new variable.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the integral of 2s/(1 + s²)² from 0 to T for T ≥ 0. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.5-change-of-variable/julia
julia -i starter.jl
```

At `julia>` try `integrated_response(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the answer shrinks as T grows, check your antiderivative’s sign against the nonnegative integrand.

**Teach back.** Which part of the old integrand accounts for the new differential? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Integrate 4s/(2 + s²)² from 1 to 3. Predict how using the old bounds would change your result. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
