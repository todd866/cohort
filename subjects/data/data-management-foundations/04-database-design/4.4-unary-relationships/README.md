# 4.4 · Unary relationships

**Objective.** Produce parent IDs and child IDs for the station hierarchy. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.4, chapter PDF p. 30. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A unary relationship connects two roles in a single entity set. One person mentoring another is another example.

**Your turn.** Produce parent IDs and child IDs for the station hierarchy. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, 2], [1, 3]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Do not turn a missing parent into zero.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the pairs after assigning Cedar to Birch.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
