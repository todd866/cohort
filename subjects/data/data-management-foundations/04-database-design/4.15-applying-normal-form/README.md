# 4.15 · Applying normal form

**Objective.** Reconstruct reading ID, station name and voltage from the normalized station and reading tables. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.15, chapter PDF p. 117. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Moving a repeated station description to its own table helps only if the original facts can be recovered by key.

**Your turn.** Reconstruct reading ID, station name and voltage from the normalized station and reading tables. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11, "Aster", 8.0], [12, "Aster", null], [13, "Birch", 12.0], [14, "Birch", 12.0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Verify that every input reading reappears exactly once.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Describe a mistaken join that loses or multiplies readings.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
