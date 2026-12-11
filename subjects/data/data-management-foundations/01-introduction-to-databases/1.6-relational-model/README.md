# 1.6 · Relational model

**Objective.** Return the distinct station IDs that occur in reading. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 1, §1.6, chapter PDF p. 36. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A candidate key distinguishes rows. Two samples may share a station but still have different reading IDs.

**Your turn.** Return the distinct station IDs that occur in reading. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1], [2]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Do repeated station keys represent repeated stations or repeated observations?<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the result if a reading is added at Cedar.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
