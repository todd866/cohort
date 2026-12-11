# 4.10 · Implementing entities

**Objective.** Implement technician(id, display_name) with stable integer identity and a required name. Every stored row needs a non-NULL integer ID. SQLite may assign an integer primary key when an input omits it. Add (1,'Kay') and (2,'Kay'). Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.10, chapter PDF p. 70. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** Different people can share a display name. Using it as their only identity would collapse two people.

**Your turn.** Implement technician(id, display_name) with stable integer identity and a required name. Every stored row needs a non-NULL integer ID. SQLite may assign an integer primary key when an input omits it. Add (1,'Kay') and (2,'Kay'). Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Open `python -m sqlite3 .attempts/practice.sqlite3` for interactive work. At each new SQLite prompt, enter `PRAGMA foreign_keys=ON;`, then `PRAGMA foreign_keys;` and confirm it returns `1`. Exit with `.quit`.

<details><summary>First hint</summary>A repeated name should survive while a repeated ID should fail.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Which rule would change if a badge number became available?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
