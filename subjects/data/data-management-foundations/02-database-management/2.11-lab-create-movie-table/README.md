# 2.11 · LAB - Create Movie table

**Objective.** Create instrument(id INTEGER PRIMARY KEY, serial VARCHAR(100) NOT NULL UNIQUE) and insert (7, 'P7'). Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.11, chapter PDF p. 99. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A synthetic serial can be a second unique identifier while an integer acts as the primary key.

**Your turn.** Create instrument(id INTEGER PRIMARY KEY, serial VARCHAR(100) NOT NULL UNIQUE) and insert (7, 'P7'). Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** One row, 7 and P7. The integer id is the primary key and serial is variable-length text. After running your starter, run this in a query tab connected to the same database.

```sql
SELECT id, serial FROM instrument;
SHOW COLUMNS FROM instrument;
```

Run each of these separately. Each should fail.

```sql
insert into instrument values(8,'P7');
insert into instrument values(7,'P8');
insert into instrument values(8,null);
```

<details><summary>First hint</summary>Try duplicating the serial under a different ID.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Choose a field that should permit duplicates and explain why.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
