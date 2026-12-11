# 2.9 · Referential integrity

**Objective.** Delete Cedar, the station with no readings. Preserve the referenced stations and all readings. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.9, chapter PDF p. 72. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A childless parent can be removed without stranding a child row.

**Your turn.** Delete Cedar, the station with no readings. Preserve the referenced stations and all readings. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["station", 1, "Aster", null], ["station", 2, "Birch", 1], ["reading", 11, 1, 8.0], ["reading", 12, 1, null], ["reading", 13, 2, 12.0], ["reading", 14, 2, 12.0]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
SELECT 'station', id, name, parent_id FROM station UNION ALL SELECT 'reading', id, station_id, volts FROM reading;
```

<details><summary>First hint</summary>Identify both inbound relationships before deleting.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Explain what would prevent deleting Aster first.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
