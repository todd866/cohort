# Does refinement reduce the error?

First complete a hand prediction and work through the [Riemann sum starter](README.md). Now measure the change as a single parameter varies. **Signed error** preserves the direction of the miss. **Absolute error** measures its magnitude. The reference area and sign convention are declared in the [topic metadata](../lesson.json). For the mathematical setting see [OpenStax, Calculus Volume 2, §1.1 Approximating Areas](https://openstax.org/books/calculus-volume-2/pages/1-1-approximating-areas) (accessed 2026-12-09).

**Worked example.** A reference reading is 5 units. An instrument reads 4. Its signed error is −1 and the size of the difference is 1 unit. Write these as separate columns. Repeat that thought experiment with a reading equal to the reference.

**Your attempt.** Fix the square function, its interval [0, 1] and the left rule. Predict the signs of the errors at 4, 8 and 16 rectangles and which absolute error will be smallest. Open [src/Refinement.jl](src/Refinement.jl), implement the error table and keep the counts in the caller's order. Run the independent bookkeeping checks before connecting your own estimator.

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/julia
julia --project=. test/refinement.jl
julia --project=.
```

At `julia>`, enter these expressions one by one after saving your functions.

```julia
include("src/RiemannSums.jl")
include("src/Refinement.jl")
using .RiemannSums, .Refinement
left_estimate(n) = riemann_sum(x -> x^2, 0, 1, n, :left)
error_trace(left_estimate, 1//3, [4, 8, 16])
```

The untouched error-table starter returns `missing`. The contract prints “Broken” for unfinished checks. If the table order or error sign fails, work with a single known estimate below the reference before returning to your three rows. Enter `exit()` to leave.

<details><summary>First hint</summary>

Name the one quantity you deliberately changed and the quantities held fixed.

</details>

<details><summary>Second hint, after another attempt</summary>

Write a row for an estimate equal to the reference. Then lower only the estimate and watch which column can go negative.

</details>

**Teach back.** What could the sign tell you that the absolute error would conceal? Does this observation establish a rate of convergence for every continuous function? Save a response before opening the [delayed variation](refinement-variation.md). Continue to [a passive membrane step](../../../enrichment/single-neuron/julia/README.md).

Original guide, checks and starter by OpenAI Codex, 2026-12-09. The learner owns the error implementation, interpretation and explanation.
