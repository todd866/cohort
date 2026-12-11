# Predict a weighted score

Start here if you can multiply signed numbers and add them. A feature is an input measurement. A weight controls how much a one-unit change in that measurement changes a score. In this original miniature model, an alert fires when the score reaches its threshold. The model and all thresholds are invented for this exercise.

**Worked example.** A shelf flag scores one point per empty slot plus two points per overdue order. One empty slot and two overdue orders score five. A threshold of five fires, including equality.

**Your paper task.** A fictional sorter uses weights `(2, -1)`, bias `1`, features `(3, 4)` and threshold `3`. Predict the score and decision. Change only the second feature by one. Commit your predictions before editing.

**Open** [starter.py](python/starter.py) and implement the two documented functions. From the `python` directory beside this guide run `python -m unittest -v`. [First Python session](../../../../../docs/toolchains/python.md). An unfinished check skips. When a check fails, recompute just the contribution corresponding to its changed feature.

<details><summary>Hint 1</summary>Pair corresponding feature and weight positions on paper.<details><summary>Hint 2</summary>Trace a negative weight separately. Add the bias only once.</details></details>

**Teach back.** If two records trigger the same alert, must their scores match? Justify your answer with a pair of inputs you chose. Stop after a fresh input gives the same answer on paper and in code. For a delayed check, have a study partner choose a new pair of signed weights and a boundary case. Log the answer before running it.
Original prompts, fixtures and tests by OpenAI Codex, 2026-12-09. You own your prediction, implementation, interpretation and teach-back. A passing scaffold check records implementation readiness.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
