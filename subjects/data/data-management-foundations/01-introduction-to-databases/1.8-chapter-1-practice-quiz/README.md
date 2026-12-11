# 1.8 · Chapter 1 Practice Quiz

**Objective.** Return the IDs of stations with no parent; use the missing-value marker explicitly. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 1, §1.8, chapter PDF p. 47. Only the heading was available in the printed source. This independent exercise uses SQLite.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** In a folder hierarchy the top folder can be a real row without a parent.

**Your turn.** Return the IDs of stations with no parent; use the missing-value marker explicitly. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively. Each new SQLite connection starts with its own settings. Enter `PRAGMA foreign_keys=ON;` and confirm `PRAGMA foreign_keys;` prints 1 before testing a relationship. Enter `.quit` to exit.

<details><summary>First hint</summary>An absent parent differs from an ID of zero.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Consider two roots; explain how the query result changes.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
