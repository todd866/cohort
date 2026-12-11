# AGENTS — ebbifold policy

Canonical, vendor-neutral policy for local/cloud coding agents working in this
repository. This file is the single source of truth; follow it and the linked
adapters. Do not add a second full policy copy for any agent.

- **Educational language policy** — see [tool choices](docs/policy/educational-languages.md) and the [lesson template](docs/lesson-template.md).
- **Human-first learning** — see `docs/policy/human-learning-boundary.md`
- **Cross-agent compatibility matrix** — see `docs/policy/agent-compatibility.md`
- **Reproducibility & integrity** — see `docs/policy/integrity.md`

## What this repository is

Local-first personal AI-engineering study system. The Python package
(`engine/src/ebbifold/`) is the implementation of record; an upstream
TypeScript application was retired after golden-fixture parity was captured.
The active Calculus II study corpus and synthetic regression fixtures under `open-content/` have separate admission checks. This repository is a
fork of `todd866/cohort` (MIT software; CC BY 4.0 educational content).

The inherited medical corpus was retired per owner decision (#61):
`open-content/usmle/` and `open-content/modules/` now hold a small synthetic
domain-neutral regression corpus (regenerate with
`python scripts/generate_synthetic_corpus.py` using the engine/ venv); it is test
infrastructure, not a study path. Provenance record:
`docs/inventory/medical-retirement.md`. License, copyright, and attribution
rules are audited in `docs/licensing/audit.md`; preserve every inherited
notice.

## Engineering conventions

- Python 3.12+, managed with `uv`; test with `pytest`; lint with `Ruff`.
- Commit applicable lockfiles (`engine/uv.lock`). Keep lab dependencies out of
  the core engine.
- `engine/tests/` is the active validation gate. Do not weaken tests to admit
  an invalid record.
- Immutable raw telemetry, actual timestamps/units/provenance, and committed
  golden fixtures are the data contract. Do not convert or re-author corpus
  JSON.
- Follow the canonical architecture (`docs/typescript-cutover.md`, `docs/python-port-plan.md`).

## Collaboration

- Issue-linked, focused changes. Do not touch unrelated work.
- No destructive operations without explicit approval. Report blockers and actual test results.
- Truthful attribution: distinguish human-authored from agent-assisted work; do not imply mastery from agent-generated code.
- Keep raw telemetry and private prompts out of Git.

## Verification

Test behavior in disposable tasks before relying on it. See
`docs/policy/human-learning-boundary.md` for the protected-exercise checks and
`docs/policy/agent-compatibility.md` for per-agent evidence and fallbacks.
