# 3.8 · View tables

**Objective.** Create a view named known_readings with columns id and volts, omitting unknown observations. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.8, chapter PDF p. 61. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A live view lists test cells with positive charge. If cell Q changes from 0 to 4 mAh, the next read of the view gains Q. A table copied before the update still has the earlier rows.

**Your turn.** Create a view named known_readings with columns id and volts, omitting unknown observations. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11, 8.0], [13, 12.0], [14, 12.0]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select id,volts from known_readings;
```

For a second check, run the following fixture changes.

```sql
UPDATE reading SET volts=6 WHERE id=12;
```

Then run this observation.

```sql
select k.id,k.volts from known_readings k where exists (select 1 from information_schema.views where table_schema=database() and table_name='known_readings');
```
Expected `[[11, 8], [12, 6], [13, 12], [14, 12]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Put the missing-value predicate inside the view definition.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict how the view changes after filling reading 12.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
