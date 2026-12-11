# 1.5 · MySQL

**Objective.** Use the local SQLite engine to return its numeric major version as an integer. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 1, §1.5, chapter PDF p. 36. Only the heading was available in the printed source. This independent exercise uses SQLite.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** Two SQL engines can store the same tables and expose different version functions. SQLite provides sqlite_version().

**Your turn.** Use the local SQLite engine to return its numeric major version as an integer. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively. Each new SQLite connection starts with its own settings. Enter `PRAGMA foreign_keys=ON;` and confirm `PRAGMA foreign_keys;` prints 1 before testing a relationship. Enter `.quit` to exit.

<details><summary>First hint</summary>Read the first component of sqlite_version(), not the Python version.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Compare the client version with the engine reported inside a query.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
