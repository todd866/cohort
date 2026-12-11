# Repair candidates and replay

Prerequisites: D426 chapters 1–3, table keys and filtering. In an original two-candidate batch, two accepted candidates can include one replayed and one awaiting replay. Acceptance alone gives you no replay count.

**Paper task.** Return outcome, recorded replay status and count for each observed pair. Predict all three counts and reconcile their sum to six.

The six facts in [status.csv](sql/status.csv) are a projection of source lines 1–6. Match `id` to `record_id` in the pinned evidence and retain only `result.outcome` and the reported replay status. Codex independently joined and counted these fields. It did not execute repair payloads. The project card distinguishes partially replayed cases; its own execution claims remain attributed to the publisher. Generated records are Apache-2.0 and underlying programs retain MIT terms. This fixture carries status facts only. [Collection](https://huggingface.co/collections/rmems/synthetic-data-factory-procedural-and-deterministic) · [Pinned card](https://huggingface.co/datasets/rmems/python-function-repair-20261006/blob/6332b5539127f0f89476b8c91306b63b92fb9fb9/README.md) · [Candidates](https://huggingface.co/datasets/rmems/python-function-repair-20261006/blob/6332b5539127f0f89476b8c91306b63b92fb9fb9/data/raw/candidates.jsonl) · [Replay evidence](https://huggingface.co/datasets/rmems/python-function-repair-20261006/blob/6332b5539127f0f89476b8c91306b63b92fb9fb9/evidence/REPLAY.json)

Follow the [Devin setup](../../../README.md#run-an-exercise-in-devin), then run [setup.sql](sql/setup.sql) in the same connection. Open [starter.sql](sql/starter.sql) and select `d426_sandbox`. You can inspect the sample inputs in a query tab.

```sql
select * from candidate order by source_line;
```

**Verify.** Expected rows are `[["accepted", "replayed", 4], ["accepted", "not_replayed", 1], ["rejected", "not_replayed", 1]]` (where null represents SQL NULL).

<details><summary>Hint 1</summary>Treat acceptance and replay as two columns. An accepted candidate may never have been replayed.<details><summary>Hint 2</summary>List the keys represented by each input row and mark the rows that should reach the result.</details></details>

**Teach back.** Explain one case where an absent row means something different from a zero-valued result. **Later variation.** If a seventh rejected candidate passes a later independent replay, which group changes?

Original exercise and SQLite harness by OpenAI Codex, 2026-12-09. Dataset facts are credited above. Local study use; no training pipeline consumes these materials.
