# GPU energy lab — E078 Riemann sums on real telemetry

Numerical integration of measured GPU power during gaming sessions. **You
implement the integration** in `starter.py`; everything else is plumbing.

## Sources

- `rmems` gaming-hardware telemetry datasets on Hugging Face — public parquet
  batches (`gpu_telemetry_v2_batch_*.parquet`). Loading parquet needs the
  optional dependencies: `uv pip install pandas pyarrow`.
- `fixtures/synthetic_session.csv` — small deterministic trace for tests and
  offline practice. Step-shaped bursts make hand-computed trapezoids exact.

## Layout

- `starter.py` — learner-owned: trapezoid rule, joules/watt-hours, mean
  power, per-session aggregation.
- `io.py` — agent-maintained: CSV loading with timestamp/power validation,
  canonical trace export, Hugging Face parquet loading.
- `hints/level-{1,2,3}.md`.

## Trace export contract

All exports use the CSV header `time_s,power_w` with seconds and watts, so
traces round-trip between the lab, the Manim studio, and the dashboard.

Deferred: local AI-inference energy experiments (#57).
