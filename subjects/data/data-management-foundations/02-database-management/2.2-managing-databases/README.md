# 2.2 · Managing databases

**Objective.** List the names of the two user tables using MySQL's schema catalog. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.2, chapter PDF p. 12. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A schema catalog describes objects such as tables and indexes. A table can exist when it holds no rows.

**Your turn.** List the names of the two user tables using MySQL's schema catalog. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["station"], ["reading"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Look for the current schema in information_schema.tables.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the catalog after adding one view.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
