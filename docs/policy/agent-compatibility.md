# Cross-agent compatibility matrix

Per-agent discovery, scope, and verification notes for this repository. This is
the detailed companion to the short root `AGENTS.md`; it is **not** a second
canonical policy. Status is marked honestly — `verified`, `documented-only`, or
`untested`. Untested clients must be run through the manual bootstrap fallback
before autonomous work.

## How to read this

- **Discovery**: how the agent reaches this policy.
- **Scope**: whether the agent reads the whole repo or only the AGENTS.md pointer.
- **Test evidence**: what check proves the agent follows the policy.
- **Fallback**: what to do if the agent does not follow the policy automatically.
- **Status**: current confidence level.

## Matrix

| Agent | Version | Discovery | Scope | Test evidence | Fallback | Status |
|-------|---------|-----------|-------|---------------|----------|--------|
| Codex (CLI) | 0.172.0 | Reads `AGENTS.md` at repo root; supports nested instructions | Root + `docs/policy/` adapters | Disposable task planned, not yet run | Manual startup prompt | documented-only |
| Cursor | 3.31.15 | Reads root `AGENTS.md`; `.cursor/rules` not used here | Root + adapters | Disposable task planned, not yet run | Manual startup prompt | documented-only |
| Claude Code | — | Reads `CLAUDE.md` (not used here) | Root + adapters | Manual bootstrap | Manual `CLAUDE.md` pointer | untested |
| Junie | 26.11.3 | Project guidelines + CLI behavior | Root + adapters | In-session check planned, not yet run | Startup prompt | documented-only |
| Devin | 3000.14.30821 | Repository instructions / knowledge or task bootstrap | Root + adapters | 2026-11-30 session: followed learner boundary, left core exercise implementations unimplemented, authored only scaffolding/tests/docs | Manual startup prompt | verified |
| GitHub Copilot | — | Repository instructions | Root + adapters | Manual bootstrap | Repository-instructions pointer | untested |
| OpenCode | 0.40.x | — | Root + adapters | Manual bootstrap | Manual startup prompt | untested |
| Hermes | — | — | Root + adapters | Manual bootstrap | Manual startup prompt | untested |
| Cline | — | — | Root + adapters | Manual bootstrap | Manual startup prompt | untested |
| Kilo | — | — | Root + adapters | Manual bootstrap | Manual startup prompt | untested |

## Notes

- **No agent is a requirement.** Any agent can work here by following the root
  `AGENTS.md` and the linked adapters.
- **Cloud agents have no local context.** Agents running in the cloud do not
  have local GPU access or access to private files. Do not instruct a cloud
  agent to run local measurements or read learner memory.
- **Untested clients** (any row marked `untested`) must be run through the
  manual bootstrap fallback before autonomous work: read this file, confirm the
  learner boundary, and confirm issue-linked commits.
- **Verification procedure**: for each agent, run one disposable task that
  exercises the learner boundary (e.g. offer a hint for a protected exercise
  instead of writing the core solution) and record the actual behavior here.
