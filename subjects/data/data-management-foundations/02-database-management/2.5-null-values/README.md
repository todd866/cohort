# 2.5 · Null values

**Objective.** Return total reading rows and the number with known voltage, in that order. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.5, chapter PDF p. 36. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A missing measurement is different from a measured zero. Counting a nullable expression can drop rows.

**Your turn.** Return total reading rows and the number with known voltage, in that order. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[4, 3]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Compare COUNT(*) with counting the nullable column.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict both counts after adding a measured zero.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
