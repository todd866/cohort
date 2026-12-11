# Casino mathematics lab — probability and behavioral risk

Start with the [shared topic guide](../README.md) and [first Python session](../../../../../../docs/toolchains/python.md). Open [starter.py](starter.py). Run `python -m unittest discover -s tests -v` from this directory.

Your first major independent programming project. Everything here is
**fictional and offline**: invented games, a fictional currency ("sparks"),
scripted deterministic streams. Live wagering, trading integrations, and
betting recommendations are permanently out of scope — this lab exists to
understand the mathematics of why the house wins, not to play.

## Mathematical prerequisites

- Probability: expectation as a probability-weighted average; variance as
  spread around the expectation; an introductory probability source covers
  the needed pieces.
- Sequences and recurrence relations for the gambler's ruin derivation.
- No calculus required for the core module.

## Scope and layout

- `starter.py` — core module, learner-owned: expected value, house edge,
  variance, random walks, drawdowns, gambler's ruin.
- `fixtures.py` — fictional games and scripted outcome streams (read-only).
- `sportsbook_starter.py`, `prediction_market_starter.py`,
  `behavioral_risk_starter.py` — later modules: implied probability, margins,
  fees, settlement, near misses, loss chasing. Scaffolded signatures only.
- `hints/level-{1,2,3}.md` — graduated hints; reveal one at a time.

## Plot-ready output contracts

`random_walk` and `drawdown_series` return plain lists of floats indexed by
round — pass them directly to `matplotlib.pyplot.plot`. No plotting library
is required to complete the exercises; visualization examples live in the
Manim studio (`studio/`) and dashboard experiments.

## Tests

```
python -m unittest discover -s tests -v   # from this directory
```

The harness skips functions you have not implemented yet and fails on wrong
results. The tests do state expected outputs for their fixed examples —
that is verification of your implementation, not the method for deriving them.

## The first video

The Manim studio's first production target is *why the house tends to win*:
the emberwheel fixture's arithmetic — payout odds versus true odds — is the
worked example. Your verified numbers from this lab feed that animation.
