# 4.7 · Strong and weak entities

**Objective.** Create channel(station_id, local_no) whose identity is local to a station. Require both parts of that identity. Store channel 1 at both stations 1 and 2. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.7, chapter PDF p. 46. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Room 3 may exist in multiple buildings. Its local number needs an owner to identify the room.

**Your turn.** Create channel(station_id, local_no) whose identity is local to a station. Require both parts of that identity. Store channel 1 at both stations 1 and 2. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, 1], [2, 1]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select * from channel;
```

Run each of these separately. Each should fail.

```sql
insert into channel values(2,1);
insert into channel values(99,1);
insert into channel values(null,4);
insert into channel values(2,null);
```

For a second check, run the following fixture changes.

```sql
insert into channel values(1,2);
```

Then run this observation.

```sql
select station_id,local_no from channel;
```
Expected `[[1, 1], [1, 2], [2, 1]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Make the owner and local number the key together.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict what would happen if a third station adds channel 1.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
