# 2.7 · Primary keys

**Objective.** Create tray(id INTEGER PRIMARY KEY, label VARCHAR(100)), then insert tray 9 named moss. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.7, chapter PDF p. 51. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** An inventory label can repeat while the tray ID must distinguish two trays.

**Your turn.** Create tray(id INTEGER PRIMARY KEY, label VARCHAR(100)), then insert tray 9 named moss. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** One row, 9 and moss. The sole primary key is the integer id. After running your starter, run this in a query tab connected to the same database.

```sql
SELECT id, label FROM tray;
SHOW COLUMNS FROM tray;
```

Run each of these separately. Each should fail.

```sql
insert into tray values(9,'fern');
```

<details><summary>First hint</summary>Try inserting a second tray with the same ID.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Design a different key if labels may change.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
