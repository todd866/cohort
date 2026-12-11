# Episodes with and without recorded steps

Prerequisites: D426 chapters 1–3, table keys and filtering. One episode with two steps joins to two rows. A second episode with none adds a padded row on a left join.

**Paper task.** Sketch episode and step, label their primary and foreign keys, predict the left join row count, then return episode ID and number of recorded steps for every episode.

The card describes ordered coding steps grouped into episodes. These episode names and steps were written independently for this lab. The linked dataset contains hosted Claude Fable 5 outputs; the pinned rights record declares research-only use, blocked training and unresolved redistribution. [Collection](https://huggingface.co/collections/rmems/synthetic-data-factory-anthropic-claude-fable-5) · [Card](https://huggingface.co/datasets/rmems/agentic-coding-trajectories/blob/2829b1138087f0967c5ca02b4b2de3db3bbe1572/README.md) · [File identified by the card](https://huggingface.co/datasets/rmems/agentic-coding-trajectories/blob/2829b1138087f0967c5ca02b4b2de3db3bbe1572/data/raw/episodes.jsonl) · [Rights](https://huggingface.co/datasets/rmems/agentic-coding-trajectories/blob/2829b1138087f0967c5ca02b4b2de3db3bbe1572/rights.json)

Follow the [Devin setup](../../../README.md#run-an-exercise-in-devin), then run [setup.sql](sql/setup.sql) in the same connection. Open [starter.sql](sql/starter.sql) and select `d426_sandbox`. You can inspect the sample inputs in a query tab.

```sql
select * from episode;
select * from step order by episode_id,position;
```

**Verify.** Expected rows are `[[1, 3], [2, 1], [3, 0]]` (where null represents SQL NULL).

<details><summary>Hint 1</summary>COUNT the step's non-null position. A padded row for an empty episode is not a recorded step.<details><summary>Hint 2</summary>List the keys represented by each input row and mark the rows that should reach the result.</details></details>

**Teach back.** Explain one case where an absent row means something different from a zero-valued result. **Later variation.** Add episode 4 without steps. Predict the raw join count and the aggregate row count separately.

Original exercise and SQLite harness by OpenAI Codex, 2026-12-09. Dataset facts are credited above. Local study use; no training pipeline consumes these materials.
