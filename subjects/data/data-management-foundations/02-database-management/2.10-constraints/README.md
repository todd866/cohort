# 2.10 · Constraints

**Objective.** Create bin(qty INTEGER NOT NULL CHECK(qty >= 0)); store an empty bin with quantity zero. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.10, chapter PDF p. 85. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A domain rule can admit 0 while rejecting negative inventory. Nullability needs its own rule.

**Your turn.** Create bin(qty INTEGER NOT NULL CHECK(qty >= 0)); store an empty bin with quantity zero. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[0]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select qty from bin;
```

Run each of these separately. Each should fail.

```sql
insert into bin values(-1);
insert into bin values(null);
```

<details><summary>First hint</summary>Test zero, negative one and NULL independently.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Adapt the rule on paper for a maximum capacity of 12.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
