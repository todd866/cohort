# 5.3 · Chapter 5 Practice Quiz

**Objective.** Create an index named by_station_voltage with station_id first and volts second. Predict which left-prefix lookup it supports. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 5, §5.3, chapter PDF p. 12. Only the heading was available in the printed source. This independent exercise uses SQLite.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** A multicolumn directory sorted by city and then street is naturally suited to finding all streets in a city.

**Your turn.** Create an index named by_station_voltage with station_id first and volts second. Predict which left-prefix lookup it supports. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively and `.quit` to exit.

<details><summary>First hint</summary>The sequence number in pragma_index_info describes index-column order.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Swap the sort columns on paper and predict which lookup benefits.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
