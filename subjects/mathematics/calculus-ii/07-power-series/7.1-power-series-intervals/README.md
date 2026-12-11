# Power series and functions

**E078 §7.1 · Power Series.** Before starting, use a geometric series and test both endpoints of an interval.

A power series is a series whose terms depend on an input. Convergence can change as that input moves away from the center, and each endpoint needs its own check. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §7.1, chapter PDF pp. 1–25.

**Worked example.** The series with terms (x/2)ᵏ starting at k = 0 has ratio 1/2 at x = 1 and sum 2. At x = 2 its terms are all 1 and the series diverges.

**On paper.** Investigate the powers ((x − 2)/3)ᵏ. Derive the open interval where the series sums and test its two endpoints individually. Predict the first four terms at x = 4. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Find the distance from the series center before comparing with the ratio criterion.

<details>
<summary>Second hint, after another attempt</summary>

Evaluate the partial sums at an endpoint instead of applying the interior formula there.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the sum of terms k = 0, 1, 2, 3 for this series, for real x including both convergence endpoints. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/07-power-series/7.1-power-series-intervals/julia
julia -i starter.jl
```

At `julia>` try `four_term_sum(2)`. Once implemented, the small calibration case should give `1` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If either endpoint raises an error, remember the requested output is a finite polynomial at every real x.

**Teach back.** How can a finite sum evaluated at an endpoint conceal divergence of the infinite series? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Change the center to −1 and the denominator to 2. Compare the series values one unit to either side of the center. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
