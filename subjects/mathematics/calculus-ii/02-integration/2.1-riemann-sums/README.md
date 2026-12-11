# Riemann sums

**E078 · Chapter 2, Integration · §2.1 Approximating areas.** Draw four rectangles, predict whether they give too much or too little area, then test the prediction in Julia. Stop when you can explain the error using one rectangle in your drawing.

## Before opening an editor

You need the area of a rectangle, the ability to plot a point and the meaning of `x²`. A **partition** divides the horizontal interval into pieces. Within each piece a **sample point** tells you where to read the height of the curve. The width and that height determine the rectangle’s contribution. A **Riemann sum** adds the contributions. Imagine holding a ruler level at the chosen height while the curve moves underneath it. Where do you see a gap or an overlap? Source: *Calculus II for Engineers*, zyBooks WGUE078v1, §2.1, chapter PDF pp. 8–10 and 19–20.

**Worked example.** A pump moves 3 liters per minute from minute 5 through minute 9. Mark 5, 7 and 9 on a time axis. The first two-minute rectangle represents 2 min × 3 L/min = 6 L. The second adds another 6 L. The volume is 12 L. Either endpoint works here because the rate is constant. Check by multiplying the full four minutes by the rate. This is an original example of the rectangle construction.

**Your paper attempt.** Sketch `y = x²` on `[0, 1]`. Split the interval into four equal parts. Draw four **left** rectangles and label one horizontal coordinate, its height and its width. The first rectangle can have a height of zero. Write a prediction for the sign of `estimate − exact area` and explain it using your picture. Predict what will happen at 8 and 16 rectangles. Leave a dated original or a notebook page reference in your private study record before opening a hint or the plot. The source discusses comparing partition sizes on pp. 16–19.

<details>
<summary>First hint, if your sketch has stalled</summary>

Mark the five boundaries first. Touch the left edge of just one strip. Which point on the curve sits directly above your fingertip?

<details>
<summary>Next hint, after another attempt</summary>

Trace the top of that rectangle across the entire strip. Compare it with the curve at a point strictly inside the strip. Use the same comparison on the other strips.

</details>
</details>

## Test your prediction in Julia

From the repository root, open [RiemannSums.jl](julia/src/RiemannSums.jl) in any editor. Julia lets you try a single function against your paper values before building the whole sum. The [Julia starter guide](julia/README.md) covers setup. In a terminal:

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/julia
julia --project=.
```

At the `julia>` prompt enter each line separately:

```julia
2^3
include("src/RiemannSums.jl")
using .RiemannSums
```

The first line prints `8`. The file loads even while the exercise is unfinished. Write your own `partition_width` first, then compare `partition_width(5, 9, 2)` with the width of a pump rectangle. Build and check the remaining functions one at a time. In Julia, rectangle number 1 refers to the first strip. Its sample coordinate depends on the interval and the sampling rule.

After implementing `riemann_sum`, enter `[riemann_sum(x -> x^2, 0, 1, n, :left) for n in (4, 8, 16)]`. Record the values beside your original prediction. If the values move in the opposite direction to your sketch, compare the sample coordinate of rectangle 2 with the mark on paper. Exit with `exit()`. In the **same directory**, run the focused checks:

```sh
julia --project=. test/runtests.jl
```

An unfinished function skips its check. A failed comparison identifies the input and expected behavior to revisit. For a partition failure, count boundaries and strips on a nonzero interval. For a constant-rate failure, put units on a single contribution before changing the sum.

## See the rectangles and explain one

From the repository root launch the desktop visualization:

```sh
uv run --project engine python -m ebbifold.labs.riemann_app
```

Choose the square function, the left rule and four partitions. Select a rectangle, enter your prediction and use **Reveal estimate and error**. Change only the count to eight, choose **Update**, make the next prediction and reveal. Repeat at sixteen. The [visualization settings](lesson.json) describe the choices. To trace a plotted rectangle, follow `update_experiment` and `draw` in [the desktop window](../../../../../engine/src/ebbifold/labs/riemann_app.py) through [the calculation](../../../../../engine/src/ebbifold/labs/riemann.py). A rectangle’s ordinal identifies its row. Its left, right and sample coordinates place it on the number line. The [SVG exporter](../../../../../engine/src/ebbifold/labs/riemann_svg.py) uses this same geometry.

**Teach back.** Point to the part of a single strip that explains your predicted sign. What changes about that patch when the strip is split in two? Save your own explanation, the actual help used, and any dated correction alongside the original.

**Return later.** Use the [daily study route](../../../../../docs/daily-study.md) for a fresh independent item for `competency:e078:2.1:riemann-sums`. Record the new answer and reasoning before feedback. For assisted practice afterward, open a variation:

<details>
<summary>Open a different paper problem</summary>

A tank drains at `6 − t` liters per minute between minutes 2 and 5. Sketch three **right** rectangles. Predict the sign of the volume error and explain what changes if the heights are sampled halfway across each strip. Check the prediction with your own Julia function.

</details>

## Try the same topic in another language

| Workspace | What to try |
| --- | --- |
| [Julia](julia/README.md) | Compare your hand prediction with a small numerical experiment. |
| [Python](python/README.md) | Build the sum from seven small contracts. |
| [Rust](rust/README.md) | Express the partition and sampling rules in typed functions. |
| [SQLite](sql/README.md) | Follow one row per strip through a sequence of queries. |
| [C#](csharp/README.md) | Write and check the same operations as .NET methods. |
| [Web](web/README.md) | Connect sample coordinates to a browser preview. |

Open a starter directly: [Python](python/starter.py), [Rust](rust/src/lib.rs), [Julia](julia/src/RiemannSums.jl), [SQL](sql/queries/01_partition_width.sql), [C#](csharp/src/RiemannSums.cs), or [JavaScript](web/src/riemann.js).

Try the constant-rate example first in Python and name the units of each intermediate result.

| Python contract | Question it answers |
| --- | --- |
| `sigma_sum` | What is the total of these terms, including when there are none? |
| `evaluate_function` | What value does the given function assign to this coordinate? |
| `partition_width` | How wide is one of the equal strips? |
| `partition_points` | What are the ordered boundary coordinates, including both ends? |
| `sample_point` | For a **zero-based** rectangle index and a sampling rule, where do you read the height? |
| `rectangle_area` | What signed width-times-height contribution does this strip add? |
| `riemann_sum` | What are the contributions worth across the entire interval? |

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored this original guide, examples, hints and practice prompts. The hand derivation, implementation, observations and teach-back belong to the learner. [Educational language policy](../../../../../docs/policy/educational-languages.md)

After an unaided teach-back, open the [private animation and narration handoff](../../../../../studio/riemann-handoff.md) to review the same plotted example.
