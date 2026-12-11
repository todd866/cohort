# 3.5 · Aggregate functions

**Objective.** Return station_id, known voltage count and average voltage for each represented station. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.5, chapter PDF p. 39. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Three readings of 4 V, NULL and 8 V contain two known voltages. Their sum is 12 V, so their mean is 6 V. A group with only NULL readings has zero known values and a NULL mean.

**Your turn.** Return station_id, known voltage count and average voltage for each represented station. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, 1, 8.0], [2, 2, 12.0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Choose the denominator before writing the aggregate.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the average for a group containing only NULL.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
