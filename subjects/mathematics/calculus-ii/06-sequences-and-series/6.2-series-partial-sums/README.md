# Infinite series

**E078 §6.2 · Sequences and Series.** Before starting, generate geometric terms and add signed numbers.

A series is studied through a sequence of partial sums. The value of one term and the total through that term measure different things. The source for this objective and terminology is *Calculus II for Engineers*, zyBooks WGUE078v1, §6.2, chapter PDF pp. 38–72.

**Worked example.** Deposits of 8, 4 and 2 units give successive balances 8, 12 and 14. The third term is 2 and the third partial sum is 14.

**On paper.** Add the first five terms of a series beginning at 3 with common ratio −1/2. Predict which partial sums cross the limiting total and justify the limit. Write down your result and reasoning before opening a hint or running Julia.

<details>
<summary>First hint</summary>

Give each term and its running balance separate columns.

<details>
<summary>Second hint, after another attempt</summary>

Use the first term as the contribution for index zero.

</details>
</details>

## Julia experiment

Open [starter.jl](julia/starter.jl). Return the sum of the first n terms, with first term 3 and common ratio −1/2. Accept n ≥ 0 including the empty sum. Predict an output for a second input before running it. The [Julia first-session guide](../../../../../docs/toolchains/julia.md) covers the REPL.

From the repository root:

```sh
cd subjects/mathematics/calculus-ii/06-sequences-and-series/6.2-series-partial-sums/julia
julia -i starter.jl
```

At `julia>` try `partial_balance(0)`. Once implemented, the small calibration case should give `0` (up to rounding). The original starter returns `missing`. Exit with `exit()`, write your implementation and run the focused checks from this same directory:

```sh
julia check.jl
```

`PENDING` identifies an unfinished case. A wrong submitted value stops at its first mismatch. If the second balance is larger than the first, inspect the sign of the common ratio.

**Teach back.** What does the next term explain about the gap between consecutive partial sums? Stop after you can support your answer with your paper prediction and one controlled change. Record actual help alongside your attempt.

<details>
<summary>Delayed variation · open on a later visit</summary>

Start at 4 with ratio −1/3. Predict the fourth balance and bound the remaining tail. Work independently and save the reasoning before checking the result or requesting help.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the original examples, tasks, hints, starter and check fixtures. The learner owns the derivation, implementation and interpretation. [Chapter index](../README.md) · [Educational language policy](../../../../../docs/policy/educational-languages.md)
