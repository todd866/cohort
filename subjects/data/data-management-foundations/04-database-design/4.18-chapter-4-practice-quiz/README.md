# 4.18 · Chapter 4 Practice Quiz

**Objective.** List the distinct observed links between station names and known voltage values. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.18, chapter PDF p. 129. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A value can repeat in several observations. A projection can legitimately lose observation identity if the question asks only about distinct associations.

**Your turn.** List the distinct observed links between station names and known voltage values. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["Aster", 8.0], ["Birch", 12.0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Decide which property of duplicate observations should survive.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Explain how you would recover counts if a later request needed them.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
