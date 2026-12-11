# 2.18 · LAB - Create LessonSchedule table with FK constraints

**Objective.** Create allocation(station_id, slot) with a foreign key to station and a primary key on both columns. Store (1,2), (2,2). Both columns are required. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.18, chapter PDF p. 113. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Two rooms can share a time slot; the room and time together identify a booking.

**Your turn.** Create allocation(station_id, slot) with a foreign key to station and a primary key on both columns. Store (1,2), (2,2). Both columns are required. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["station_id"], ["slot"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
SELECT LOWER(column_name) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='allocation' AND column_key='PRI' ORDER BY ordinal_position;
```

Run each of these separately. Each should fail.

```sql
insert into allocation values(1,2);
insert into allocation values(77,7);
insert into allocation values(1,null);
insert into allocation values(null,7);
```

For a second check, run the following fixture changes.

```sql
INSERT INTO allocation VALUES(1,3);
```

Then run this observation.

```sql
SELECT station_id,slot FROM allocation;
```
Expected `[[1, 2], [2, 2], [1, 3]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Check duplicate pairs and unknown parents separately.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict what happens if you key only by slot.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
