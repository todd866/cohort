# 3.6 · Join queries

**Objective.** List every station name and count its readings, including Cedar with zero. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.6, chapter PDF p. 54. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Relay A has two events and relay B has none. A left join produces three rows, one padded for B. Counting event IDs returns A = 2 and B = 0 because the padded ID is NULL.

**Your turn.** List every station name and count its readings, including Cedar with zero. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["Aster", 2], ["Birch", 2], ["Cedar", 0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Count a non-null child key.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the result for a fourth station with no observations.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
