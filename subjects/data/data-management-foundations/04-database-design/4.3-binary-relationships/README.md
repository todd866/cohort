# 4.3 · Binary relationships

**Objective.** List the IDs of stations and readings that participate in the records-at binary relationship, station first. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.3, chapter PDF p. 19. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A relationship has two participant roles even when many rows instantiate the same kind of link.

**Your turn.** List the IDs of stations and readings that participate in the records-at binary relationship, station first. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, 11], [1, 12], [2, 13], [2, 14]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Return one pair per actual association.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** How would an optional second station change the model?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
