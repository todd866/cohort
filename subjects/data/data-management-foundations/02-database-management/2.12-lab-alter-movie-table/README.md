# 2.12 · LAB - Alter Movie table

**Objective.** Add a column unit to reading with default 'V' and verify that earlier rows acquire the default on read. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.12, chapter PDF p. 101. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** An additive schema change can make an older reading usable by newer code.

**Your turn.** Add a column unit to reading with default 'V' and verify that earlier rows acquire the default on read. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11, "V"], [12, "V"], [13, "V"], [14, "V"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select id,unit from reading;
```

For a second check, run the following fixture changes.

```sql
INSERT INTO reading (id,station_id,volts) VALUES (15,2,5);
```

Then run this observation.

```sql
SELECT unit FROM reading WHERE id=15;
```
Expected `[["V"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Read one row created before the alteration.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict how a later explicit unit differs from the default.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
