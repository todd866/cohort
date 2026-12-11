# Trigonometric integrals

**E078 §4.2 · Techniques of Integration.** Before starting, use the derivatives of sine and cosine and sin²(x) + cos²(x) = 1.

A leftover sine or cosine factor can provide the differential for substituting the other function. Sketch its sign before changing variables. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.2, chapter PDF pp. 26–53.

**Worked example.** The integral of cos(t) sin(t) from 0 to π/2 becomes the integral of u from 0 to 1 with u = sin(t), giving 1/2.

**On paper.** Compute the integral of sin(x) cos²(x) from 0 to π/3. Predict whether extending it to π changes its sign or just its size. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Choose the variable whose differential accounts for the lone factor.

<details>
<summary>Second hint, after another attempt</summary>

Track how its endpoint moves as the angle increases.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the integral from zero to theta, for 0 ≤ theta ≤ π radians. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.2-trigonometric-integrals/julia
julia -i starter.jl
```

At `julia>` try `trig_accumulation(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the second half cancels the first, inspect whether the cosine factor is squared.

**Teach back.** Why can the sign of a factor change without changing the sign of the whole integrand? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Try sin³(x) cos(x) over 0 to π/3. Show which factor supplies the differential. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
