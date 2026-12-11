# 4.14 · Boyce-Codd normal form

**Objective.** A probe determines one owner. Store that fact once in probe_owner(probe,owner) and add ('P','A') and ('Q','A'). Reject a second owner for P. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.14, chapter PDF p. 117. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A determinant fixes a value. If each locker fixes its building, a locker-to-building relation can represent that dependency directly.

**Your turn.** A probe determines one owner. Store that fact once in probe_owner(probe,owner) and add ('P','A') and ('Q','A'). Reject a second owner for P. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["P", "A"], ["Q", "A"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select * from probe_owner;
```

Run each of these separately. Each should fail.

```sql
insert into probe_owner values('P','B');
```

<details><summary>First hint</summary>Ask whether the determinant identifies the whole row in the new table.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Sketch the change if one probe could have different owners on different days.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
