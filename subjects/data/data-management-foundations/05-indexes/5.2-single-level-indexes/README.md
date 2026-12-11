# 5.2 · Single-level indexes

**Objective.** Inspect EXPLAIN QUERY PLAN for a lookup by volts, add an index named by_volts on reading(volts), then compare both plans and verify the result rows. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 5, §5.2, chapter PDF p. 12. Only the heading was available in the printed source. This independent exercise uses SQLite.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** A phone directory ordered by surname helps a surname lookup. An index similarly offers another access path at a storage and write cost.

**Your turn.** Inspect EXPLAIN QUERY PLAN for a lookup by volts, add an index named by_volts on reading(volts), then compare both plans and verify the result rows. Predict the reading IDs returned by a 12 V lookup. In your SQL, also save that lookup as a view named `lookup_result` with one column named `id`. The checker reads your view before and after two new observations. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively and `.quit` to exit.

<details><summary>First hint</summary>Inspect the key column with pragma_index_info; check SCAN or SEARCH in the plan. A four-row timing is not a speed benchmark.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Try a lookup by station_id. Does the voltage index serve the new predicate?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
