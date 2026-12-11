# 1.3 · Query languages

**Objective.** Ask MySQL for the names of stations whose ID exceeds 1. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 1, §1.3, chapter PDF p. 19. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A catalog request might ask for titles after item 10. A declarative query describes the matching set.

**Your turn.** Ask MySQL for the names of stations whose ID exceeds 1. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["Birch"], ["Cedar"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Check the boundary at id 1.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Change the condition to include the boundary and predict the difference.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
