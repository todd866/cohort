# 2.8 · Foreign keys

**Objective.** Create visit with a required integer station_id and an enforced foreign key to station.id. Insert one visit for Birch. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.8, chapter PDF p. 63. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A ticket can refer to a real seat even if many tickets refer to that seat on different dates.

**Your turn.** Create visit with a required integer station_id and an enforced foreign key to station.id. Insert one visit for Birch. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** The visit references station 1. Its foreign key points from station_id to station.id. After running your starter, run this in a query tab connected to the same database.

```sql
SELECT station_id FROM visit;
SHOW CREATE TABLE visit;
```

Run each of these separately. Each should fail.

```sql
insert into visit values(99);
insert into visit values(null);
```

<details><summary>First hint</summary>Check the referenced table and its key.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict an insert for station 99 before executing it.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
