# 5.1 · Table structures

**Objective.** Return the rowid and reading ID for all observations. Explain their relationship in this fixture. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 5, §5.1, chapter PDF p. 1. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** An SQLite INTEGER PRIMARY KEY aliases the rowid on an ordinary rowid table. A text primary key does not give that same guarantee.

**Your turn.** Return the rowid and reading ID for all observations. Explain their relationship in this fixture. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively and `.quit` to exit.

<details><summary>First hint</summary>Compare both columns in one projection.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Sketch an otherwise identical WITHOUT ROWID table and predict what cannot be selected.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
