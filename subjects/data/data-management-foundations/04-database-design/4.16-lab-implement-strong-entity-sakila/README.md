# 4.16 · LAB - Implement strong entity (Sakila)

**Objective.** Create supplier(code, name) as a strong entity. Insert ('N','North') before creating any delivery records. Require both fields and a unique code. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.16, chapter PDF p. 123. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** A strong entity is identifiable on its own. A supplier can exist before its first shipment.

**Your turn.** Create supplier(code, name) as a strong entity. Insert ('N','North') before creating any delivery records. Require both fields and a unique code. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Open `python -m sqlite3 .attempts/practice.sqlite3` for interactive work. At each new SQLite prompt, enter `PRAGMA foreign_keys=ON;`, then `PRAGMA foreign_keys;` and confirm it returns `1`. Exit with `.quit`.

<details><summary>First hint</summary>Demonstrate identity without a parent row.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Contrast supplier identity with a line number inside a single order.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
