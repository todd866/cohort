# Reproducibility & experimental integrity

Rules for measured workloads, simulation, and data provenance in this
repository. These apply to every agent and to the learner.

## Environment

- Hardware: NVIDIA RTX 5080 (16 GB VRAM), AMD Ryzen 9 9950X, 64 GB DDR5.
- Inference: Ollama. Telemetry: Zeus and NVML.
- Never assume compatibility — detect the actual OS, driver, and runtime versions
  before measuring.

## Data provenance

- Preserve immutable raw telemetry, actual timestamps, units, provenance, dataset
  revisions, hardware/runtime/model parameters, seeds, and measurement boundaries.
- Label data distinctly: **measured** (real hardware capture), **theoretical**
  (analytic derivation), **simulated** (Monte Carlo or synthetic run). Never
  blur these labels.
- Never fabricate results. If a measurement is unavailable, record the gap.
- Validate local hardware/runtime compatibility before taking measurements.

## Measured workloads

For every measured workload, record:

- GitHub issue number
- Starting repository commit (SHA)
- Model identity and quantization
- Context configuration (actual Ollama context, not nominal)
- Agent and inference runtime versions
- Start and end timestamps (UTC)
- GPU power measurements and GPU joules if available
- Hardware utilization (CPU/GPU split, GPU utilization, temperature, VRAM)
- Input and output token counts where available
- Task completion status, test results, errors, and retries
- Sample gaps and measurement limitations

Do not:

- Silently change the model or context during a capture.
- Reuse a partial trace (e.g. one that started mid-run) as a baseline or a full
  task measurement.
- Compare different engineering tasks as if they were identical benchmark
  workloads.
- Extrapolate from a partial trace.

Keep raw telemetry and private prompts out of Git. Save raw CSV and a session
manifest in a timestamped folder under a local, gitignored telemetry directory
configured per machine (for example `%LOCALAPPDATA%\ebbifold\telemetry` on
Windows or `~/.local/share/ebbifold/telemetry` on Linux). Agents must not
assume access to any author-specific filesystem path.

## Controlled vs. agentic work

- Separate idle/controlled inference benchmarks from agentic coding runs.
- Start a fresh collector before each measured task; stop only that collector
  when the task finishes, fails, or is canceled, with a 30-minute safety cutoff.

## Integrity guardrails

- Preserve failed attempts as experimental observations.
- Do not overwrite unrelated work.
- Do not introduce new repositories or frameworks unnecessarily.
- Preserve upstream licensing and attribution.
- Do not publish private prompts, credentials, or learner data.
