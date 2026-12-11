# Calculus II for Engineers · E078

Start with [§2.1 Approximating areas — Riemann sums](02-integration/2.1-riemann-sums/README.md). Use paper first, predict the sign of an error and check the prediction with your own Julia implementation.

## Section coverage

The seven supplied *Calculus II for Engineers* chapter PDFs (zyBooks WGUE078v1) contain 40 numbered sections. The available chapter indexes list each section’s opening PDF page, the original lesson and its focused checks. The chapter numbers and order match the [course reference outline](https://github.com/rmems/ebbifold/issues/32). The local Knowt notes were secondary companions to the chapter prints. Keep flashcards and exams in your private Knowt folder.

The WGU *Program Guidebook: Bachelor of Science, AI Engineering*, BSAIE catalog 202607, published May 7, 2026, PDF p. 15, identifies three course competency areas. The original lessons offer the following practice.

| Guidebook competency area (paraphrased) | Source-mapped practice |
| --- | --- |
| Integration techniques and numerical approximation | Chapters 2–4, including signed accumulation, areas, volumes and quadrature refinement in §§4.5–4.6 |
| Sequences, series and convergence | Chapters 6–7, including convergence tests, power-series endpoints and Taylor error bounds |
| Separable differential equations, parametric and polar models | Chapter 5, particularly §§5.3–5.4, and Chapter 8, including parametric motion and polar geometry |

| Chapter | Sections mapped | Original lessons | PDF pages | Fixture verification |
| --- | ---: | ---: | ---: | --- |
| [2. Integration](02-integration/README.md) | 7 | 7 | 208 | 20 cases checked across §§2.2–2.7, plus the pilot’s separate suite |
| [3. Applications of Integration](03-applications-of-integration/README.md) | 6 | 6 | 194 | 20 cases checked |
| [4. Techniques of Integration](04-techniques-of-integration/README.md) | 7 | 7 | 167 | 21 cases checked |
| [5. Differential Equations](05-differential-equations/README.md) | 4 | 4 | 109 | 13 cases checked |
| [6. Sequences and Series](06-sequences-and-series/README.md) | 7 | 7 | 173 | 23 cases checked |
| [7. Power Series](07-power-series/README.md) | 4 | 4 | 124 | 13 cases checked |
| [8. Parametric Equations and Polar Coordinates](08-parametric-and-polar/README.md) | 5 | 5 | 126 | 18 cases checked |

**Source gaps.** The course reference also lists Introduction and a Formula Sheet. The supplied file set has no introductory textbook chapter with numbered sections. A formula sheet is available as a private reference. The supplied outline gives no later numbered chapter. Current live registration and any chapters added after these exports remain unverified. The three skill-shop exports provide printed descriptions. The interactive applets require the original platform.

**Reading the checks.** Each new experiment starts with a learner-owned function returning `missing`. Its focused command reports `PENDING` until a result is submitted, then compares it with fixed numerical cases and supplies one next action on a mismatch. The pilot retains its original test suites. Implementation checks concern the scaffolds. Record independent work, corrections and retests in the [daily study route](../../../docs/daily-study.md).

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the lesson scaffolds and original practice. The derivations, implementations, observations and teach-backs belong to the learner.

## Apply the mathematics

- [GPU power and energy](enrichment/gpu-energy/README.md)
- [Single-neuron dynamics](enrichment/single-neuron/README.md)

Follow the [Julia progression](JULIA-PROGRESSION.md) from hand rectangles through error measurements to a neuron simulation.
