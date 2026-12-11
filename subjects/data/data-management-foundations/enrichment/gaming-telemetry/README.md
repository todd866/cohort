# Join sessions to measured observations

Prerequisites: D426 chapters 1–3, table keys and filtering. Three independent observations of 1000, 2000 and 3000 mW average to 2 W. A missing CPU field in one of these rows still leaves three valid GPU observations.

**Paper task.** Using the offline synthetic fallback, return session label, observation count, average GPU watts and known CPU measurement count per session. Predict both groups before querying.

The pinned telemetry card identifies one capture session per configuration with `session_label`, `timestamp_ms`, `power_usage_mw` and nullable `cpu_package_power_w`. The fixture's four synthetic observations are independent of the public measurements. The card offers MIT or Apache-2.0. Raw measurements remain local. [Card, Schema and License](https://huggingface.co/datasets/rmems/gaming-telemetry/blob/66b5713ec49a90b82d0faecdeba610657f53c0bc/README.md) · [Pinned Parquet shard](https://huggingface.co/datasets/rmems/gaming-telemetry/blob/66b5713ec49a90b82d0faecdeba610657f53c0bc/cod_mw2/train-0001.parquet) · [Session manifest](https://huggingface.co/datasets/rmems/gaming-telemetry/blob/66b5713ec49a90b82d0faecdeba610657f53c0bc/cod_mw2/session_manifest.json)

Follow the [Devin setup](../../README.md#run-an-exercise-in-devin), then run [setup.sql](sql/setup.sql) in the same connection. Open [starter.sql](sql/starter.sql) and select `d426_sandbox`. You can inspect the sample inputs in a query tab.

```sql
select * from session;
select * from observation;
```

**Verify.** Expected rows are `[["paper-a", 2, 77.5, 1], ["paper-b", 2, 62, 0]]` (where null represents SQL NULL).

<details><summary>Hint 1</summary>GPU values are milliwatts; CPU values are already watts. Count known CPU values without treating a missing reading as zero.<details><summary>Hint 2</summary>List the keys represented by each input row and mark the rows that should reach the result.</details></details>

**Teach back.** Explain one case where an absent row means something different from a zero-valued result. **Later variation.** Add one observation with 0 W CPU; predict the known count and explain how it differs from NULL.

Original exercise and SQLite harness by OpenAI Codex, 2026-12-09. Dataset facts are credited above. Local study use; no training pipeline consumes these materials.
