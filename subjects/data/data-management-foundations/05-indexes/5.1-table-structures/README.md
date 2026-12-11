# 5.1 · Table structures

**Objective.** Return each reading ID and its station ID. Explain which one identifies the reading uniquely. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 5, §5.1, chapter PDF p. 1. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** InnoDB organizes table rows by the primary key. A foreign key can repeat across several rows.

**Your turn.** Return each reading ID and its station ID. Explain which one identifies the reading uniquely. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** The four pairs are (11, 1), (12, 1), (13, 2), (14, 2).

<details><summary>First hint</summary>Compare both columns in one projection.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Sketch an otherwise identical WITHOUT ROWID table and predict what cannot be selected.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
