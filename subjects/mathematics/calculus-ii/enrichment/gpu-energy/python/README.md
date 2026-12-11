# GPU energy lab — E078 Riemann sums on real telemetry

Start with the [shared topic guide](../README.md) and [first Python session](../../../../../../docs/toolchains/python.md). Open [starter.py](starter.py). Run `python -m unittest discover -s tests -v` from this directory.

Numerical integration of measured GPU power during gaming sessions. **You
implement the integration** in `starter.py`; everything else is plumbing.

## Sources

- For an optional measured-data comparison, inspect `cod_mw2/train-0001.parquet` in the pinned gaming-telemetry dataset. The provider card documents `timestamp_ms` and `power_usage_mw`. Check the file schema and session boundary before converting to seconds and watts. The offline exercise ships the original synthetic CSV. Optional parquet loading requires `pandas` and `pyarrow`. [Dataset card](https://huggingface.co/datasets/rmems/gaming-telemetry/blob/66b5713ec49a90b82d0faecdeba610657f53c0bc/README.md) and [file](https://huggingface.co/datasets/rmems/gaming-telemetry/blob/66b5713ec49a90b82d0faecdeba610657f53c0bc/cod_mw2/train-0001.parquet) (accessed 2026-12-09).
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
