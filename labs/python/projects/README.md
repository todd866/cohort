# Applied computational laboratories

Independent programming projects applying the mathematics curriculum to real
questions. Unlike textbook exercises, projects are organized by problem, not
by section — they draw on competencies from several courses without
duplicating content (progressive expansion epic #47).

## Shared conventions

**Fixtures** — small, deterministic, text-format data checked into git
(CSV/JSON/Python literals). No binary databases, no large datasets, no real
money, no personal telemetry exports. Large external datasets (e.g. the
Hugging Face telemetry batches) are streamed or downloaded at run time and
never committed.

**Learner ownership** — `starter.py` files are unimplemented by design. The
agent maintains fixtures, validation, I/O plumbing, and tests; the learner
owns every mathematical core: expected values, integrals, simulation loops,
statistical interpretation, and all conclusions. Test harnesses skip
unimplemented functions and fail wrong ones — they never reveal answers
beyond the mathematical definitions. See
`docs/policy/human-learning-boundary.md`.

**Experiments** — runnable scripts a learner writes once the tests pass.
Outputs (plots, traces, summaries) go to the gitignored `.tmp/` directory at
the repository root unless committed deliberately as report artifacts.

**Trace exports** — any time-series crossing lab boundaries (dashboard, Manim
studio, reports) uses documented column contracts:

- power traces: CSV header `time_s,power_w`, seconds and watts
- bankroll series: plain float sequences indexed by round
- spike trains: `{"times", "voltages", "spike_times"}` float sequences

**Randomness** — tests are deterministic. Where randomness is intrinsic
(simulations), the harness injects scripted streams or seeded generators;
learner code consumes randomness as an input rather than creating it, so
results stay reproducible.

## Projects

- `casino/` — probability and behavioral risk: expected value, house edge,
  variance, random walks, drawdowns, gambler's ruin (fictional currency,
  offline only). First target of the Manim studio's premiere video.
- `gpu_energy/` — numerical integration of gaming GPU power telemetry;
  E078 Riemann sums on real measured data.
- `neuromorphic/` — exponential decay, differential equations, leaky
  integrate-and-fire neurons.
