# 3.10 · Retain stations without readings

**Objective.** List every station name with matching reading IDs; show NULL for an unmatched station. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.10, chapter PDF p. 82. The source section is “LAB - Select movie ratings with left join.” The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** Cabinet A has probes 20 and 21. Cabinet B has none. Matching cabinets to probes while retaining every cabinet gives (A, 20), (A, 21) and (B, NULL).

**Your turn.** List every station name with matching reading IDs; show NULL for an unmatched station. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively and `.quit` to exit.

<details><summary>First hint</summary>Predict the join's row count before running SQL.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Add a condition requiring more than 10 V to the join’s ON clause. Predict the rows, then move that condition to WHERE and identify which station names disappear.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
