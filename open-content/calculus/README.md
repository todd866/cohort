# Calculus II for Engineers study corpus

E078 is the first Calculus II corpus in the Mathematics for AI Engineers
learning path. The [course registry](../../curriculum/catalog-202607.json)
follows the local course sequence from Introduction through Parametric Equations
and Polar Coordinates. The Formula Sheet entry is a reference.

The [v1 release](e078-v1.json) contains eight §2.1 practice problems, one
independent §2.1 mastery check, and one verified exercise each for area between
curves (§3.1), separable differential equations (§5.3), power series (§7.1),
and polar area (§8.5). The other registered topics are planned. A verified
section has a verified example or study pack. Full chapter mastery and official
assessment alignment remain outside that designation.

The local chapter exports and companion notes supplied sequence and topic
headings. The exercises, hints, and worked solutions were authored for
ebbifold and are licensed [CC BY 4.0](../../LICENSE-CONTENT.md).

## Study §2.1

Equal-width rectangles split an interval `[a, b]` into `n` subintervals of
width `(b - a)/n`. With `x_0 = a`, the boundary `x_i` is
`a + i(b - a)/n`. Pick a left, right, or midpoint sample inside each
subinterval and use its function value as the height. Sum the products of
width and height. Upper and lower sums choose a maximum and a minimum height
in each subinterval. A decreasing function puts those at the left and right
ends, respectively. A function that turns inside a subinterval can attain an
extremum between the endpoints.

Start with the algebra, summation, function-evaluation, and partition exercises.
Use the `riemann-methods` worked example to compare the three sample rules.
For a teach-back, explain how you turn a rectangle index into an input
coordinate and how monotonicity changes the choice of upper and lower heights.
One use in AI is approximating integrals of continuous probability densities
when a closed-form antiderivative is unavailable.

Run from `python/` with `uv run python -m ebbifold.review.learning_cli`.
Give answer parts in order, separated by commas. Integers, equivalent fractions
and exact finite decimals are accepted. Prompts for a multiple of π ask you to
enter its coefficient. The one approximate answer in the mastery check accepts
absolute error up to `1/20000`. Type `hint` during practice for the next cue.
Submitting shows per-part results. Add `--worked-feedback` to request the worked solution. Assisted attempts are identified in the
local history and excluded from independent recall estimates. Use `--mastery --worked-feedback`
to run the separate check before viewing its worked solution. The CLI grades the
numeric parts. Use the oral explanation to check your own reasoning.

## Consume or verify the release

- Run `uv run python -m ebbifold.review.learning_cli --audit` from `python/`.
  Admission checks the versioned JSON Schema, attribution and rights envelope,
  registry links, distinct IDs and prompts, exact answer fixtures, and item
  digests. The digest is SHA-256 of UTF-8 JSON with recursively sorted keys
  and compact separators.
- Python consumers can call `load_e078_corpus()` in
  `ebbifold.corpus.learning`. Items carry stable IDs, a primary competency,
  its direct prerequisite IDs, and references to the exact checks in
  `ebbifold.corpus.e078_checks`. Traverse the registry prerequisite graph for
  earlier dependencies.
- The [Riemann lab manifest](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/lesson.json)
  references two of the released items by ID. Lesson and future scene consumers
  can use those same IDs, and choose whether to expose a prompt, hints, or
  the worked solution. Resource references with a fragment address an item
  by ID inside the release.
