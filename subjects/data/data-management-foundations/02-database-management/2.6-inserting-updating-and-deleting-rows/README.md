# 2.6 · Inserting, updating, and deleting rows

**Objective.** Insert reading 15 at Cedar with 5 V, correct reading 11 to 9 V, then delete reading 12. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.6, chapter PDF p. 37. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A correction preserves an observation's ID; deleting it changes the number of records.

**Your turn.** Insert reading 15 at Cedar with 5 V, correct reading 11 to 9 V, then delete reading 12. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11, 1, 9.0], [13, 2, 12.0], [14, 2, 12.0], [15, 3, 5.0]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select * from reading;
```

<details><summary>First hint</summary>Trace the set of IDs after each of the three commands.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the effect of rerunning the insert without a reset.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
