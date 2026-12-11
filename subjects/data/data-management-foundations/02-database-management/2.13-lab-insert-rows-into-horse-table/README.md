# 2.13 · LAB - Insert rows into Horse table

**Objective.** Insert stations Drift (4) and Elm (5), both with parent Cedar. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.13, chapter PDF p. 103. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Two inserted records can point at the same existing parent.

**Your turn.** Insert stations Drift (4) and Elm (5), both with parent Cedar. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, "Aster", null], [2, "Birch", 1], [3, "Cedar", 1], [4, "Drift", 3], [5, "Elm", 3]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select id,name,parent_id from station;
```

<details><summary>First hint</summary>Use the parent key; the station name is stored separately.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Change the parent of one new station on paper.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
