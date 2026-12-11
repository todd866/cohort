# Human-first learning boundary

This policy separates **learner-owned** work from **agent-assisted** work. The
learner owns the mathematics and the core implementations; agents build the
surrounding infrastructure.

## Ownership

| Role | Owns | Agents may build |
|------|------|------------------|
| Learner | Math derivations, core algorithms, interpretation, narration | Collectors, loaders, fixtures, test scaffolding, simulators, visualization/rendering, documentation, review |

Concretely:

- The learner writes the core implementations (e.g. the left/right Riemann sums
  in the Calculus II topic, the neuron update in the neuromorphic lab, the
  expected-value analysis in the gambling lab). Agents do not implement these
  core pieces.
- Agents may build the scaffolding that supports the learner's own work: test
  fixtures, loader plumbing, simulation runners, visualization rendering, and
  documentation.

## Protected exercises

Exercises and solutions marked in the issue/task manifests (and the exercise
manifests themselves) are protected. Examples:

- `subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/python/starter.py` — starter code and graduated hints only.
- `subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/python/solutions/` — reference implementations, never imported by the
  starter and never treated as a solution to hand over.
- `.attempts/` (any workspace) — private local attempts; gitignored.

Protected boundaries may be overridden only with explicit human authorization,
and never to produce solutions to official assessments.

## Tutoring behavior

When tutoring the learner, an agent must:

1. Give **one hint at a time**, not a batch of hints.
2. Wait for the learner to attempt the fix before offering the next hint.
3. Let the learner write the fix; the agent does not write the learner's core
   implementation on their behalf.

## Attribution

Distinguish human-authored and agent-assisted contributions truthfully. Do not
imply mastery from agent-generated code, and do not present agent-generated
measurements or results as the learner's own verified findings.

## Privacy

Preserve private learning state and restricted course content. Do not commit
raw telemetry, learner memory, private prompts, or credentials.
