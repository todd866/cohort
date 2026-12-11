# 2.19 · Chapter 2 Practice Quiz

**Objective.** Return the station IDs whose readings contain a missing measurement. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.19, chapter PDF p. 116. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A missing measurement can require a follow-up even if the same station also has a known one.

**Your turn.** Return the station IDs whose readings contain a missing measurement. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1]]` (JSON rows, where null represents SQL NULL).
For a second check, run the following fixture changes.

```sql
INSERT INTO reading VALUES(15,1,NULL);
```

Run your query again. Expected `[[1]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Filter before identifying distinct stations.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** What if two unknown readings belong to the same station?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
