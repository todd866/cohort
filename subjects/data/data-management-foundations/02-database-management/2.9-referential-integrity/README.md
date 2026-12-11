# 2.9 · Referential integrity

**Objective.** Delete Cedar, the station with no readings. Preserve the referenced stations and all readings. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.9, chapter PDF p. 72. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** A childless parent can be removed without stranding a child row.

**Your turn.** Delete Cedar, the station with no readings. Preserve the referenced stations and all readings. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Open `python -m sqlite3 .attempts/practice.sqlite3` for interactive work. At each new SQLite prompt, enter `PRAGMA foreign_keys=ON;`, then `PRAGMA foreign_keys;` and confirm it returns `1`. Exit with `.quit`.

<details><summary>First hint</summary>Identify both inbound relationships before deleting.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Explain what would prevent deleting Aster first.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
