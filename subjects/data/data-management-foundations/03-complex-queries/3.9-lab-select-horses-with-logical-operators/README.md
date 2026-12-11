# 3.9 · Filter station readings with logical operators

**Objective.** Return readings at station 1 with a known voltage OR readings at station 2 with id 14. Return IDs only. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.9, chapter PDF p. 80. The source section is “LAB - Select horses with logical operators.” The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Accept red items heavier than 3 kg or blue items weighing exactly 1 kg. Red 4 kg and blue 1 kg qualify. Red 1 kg fails because its weight belongs to the blue condition.

**Your turn.** Return readings at station 1 with a known voltage OR readings at station 2 with id 14. Return IDs only. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11], [14]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Trace IDs 11, 12 and 13 independently.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Change the second clause to include all of station 2.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
