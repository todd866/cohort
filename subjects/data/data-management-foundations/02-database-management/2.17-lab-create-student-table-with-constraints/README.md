# 2.17 · LAB - Create Student table with constraints

**Objective.** Create tag(code VARCHAR(100) NOT NULL UNIQUE); insert 'A' and 'B'. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.17, chapter PDF p. 111. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A missing tag can violate the data contract even if uniqueness permits multiple nulls.

**Your turn.** Create tag(code VARCHAR(100) NOT NULL UNIQUE); insert 'A' and 'B'. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["A"], ["B"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select code from tag;
```

Run each of these separately. Each should fail.

```sql
insert into tag values('A');
insert into tag values(null);
```

<details><summary>First hint</summary>Check two independent rules: a missing code must be rejected, and two equal known codes must be rejected.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Explain which constraints to revisit when anonymous tags are allowed.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
