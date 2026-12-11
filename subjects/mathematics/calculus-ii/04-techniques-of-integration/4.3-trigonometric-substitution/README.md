# Trigonometric substitution

**E078 §4.3 · Techniques of Integration.** Before starting, draw a right triangle and simplify square roots.

A trigonometric substitution makes a quadratic radical resemble a triangle identity. Converting the answer back ties it to the original length. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §4.3, chapter PDF pp. 53–78.

**Worked example.** For √(16 − x²) with x = 4 sin(θ), the radical is 4 cos(θ) for 0 ≤ θ ≤ π/2. At x = 2 the angle is π/6 and the radical is 2√3.

**On paper.** Evaluate the integral of (9 + x²)^(−3/2) from 0 to b. Choose a trigonometric substitution, draw its triangle and predict the sign at b = −2. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Find the identity containing 1 plus a square.

<details>
<summary>Second hint, after another attempt</summary>

Mark the hypotenuse and opposite side on your sketch before converting back.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return that signed integral for real b. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/04-techniques-of-integration/4.3-trigonometric-substitution/julia
julia -i starter.jl
```

At `julia>` try `radical_integral(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the endpoint check at b = 0 gives a nonzero result, check both transformed bounds.

**Teach back.** Which choice of angle range keeps the radical’s sign consistent? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Set the constant 9 to 16 and use b = 3. Explain how the triangle changes. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
