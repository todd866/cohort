# 4.6 · Cardinality

**Objective.** Return each station ID and the number of child stations it has, including zero. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.6, chapter PDF p. 36. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Cardinality describes how many entities can participate. The observed maximum in one small sample may be lower than the rule allows.

**Your turn.** Return each station ID and the number of child stations it has, including zero. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, 2], [2, 0], [3, 0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Count the child ID after an outer self-join.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Draw a valid fourth child; explain what the sample cannot prove.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
