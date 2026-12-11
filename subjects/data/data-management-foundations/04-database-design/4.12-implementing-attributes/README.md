# 4.12 · Implementing attributes

**Objective.** Add a required status attribute to station with default 'online'. Mark Cedar 'offline'. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.12, chapter PDF p. 94. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Attributes at the station level should appear once per station, even when no reading exists.

**Your turn.** Add a required status attribute to station with default 'online'. Mark Cedar 'offline'. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["Aster", "online"], ["Birch", "online"], ["Cedar", "offline"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select name,status from station;
```

Run each of these separately. Each should fail.

```sql
update station set status=null where id=1;
```

For a second check, run the following fixture changes.

```sql
insert into station(id,name) values(4,'Elm');
```

Then run this observation.

```sql
select status from station where id=4;
```
Expected `[["online"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Check the old rows as well as the newly changed station.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Where would you store a status that changes per observation?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
