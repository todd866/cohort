# 2.16 · LAB - Create Horse table with constraints

**Objective.** Create dose(value INTEGER NOT NULL CHECK(value BETWEEN 1 AND 3)); store both endpoints. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.16, chapter PDF p. 109. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Allowed endpoints should be tested separately from forbidden neighbors.

**Your turn.** Create dose(value INTEGER NOT NULL CHECK(value BETWEEN 1 AND 3)); store both endpoints. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1], [3]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select value from dose;
```

Run each of these separately. Each should fail.

```sql
insert into dose values(0);
insert into dose values(4);
insert into dose values(null);
```

<details><summary>First hint</summary>Trace the values 0, 1, 3 and 4.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Design a fixture for an exclusive upper bound.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
