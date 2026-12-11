# 2.14 · LAB - Update rows in Horse table

**Objective.** Set the lowest-ID known voltage to 10 while preserving all other observations. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.14, chapter PDF p. 105. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** An UPDATE aimed at one ID keeps other equal measurements untouched.

**Your turn.** Set the lowest-ID known voltage to 10 while preserving all other observations. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11, 10.0], [12, null], [13, 12.0], [14, 12.0]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select id,volts from reading;
```

<details><summary>First hint</summary>Name the exact target before writing the update.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** How would changing every 12 V reading differ?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
