# 3.7 · Equijoins, self-joins, and cross-joins

**Objective.** Return each child station name alongside its parent's name. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.7, chapter PDF p. 54. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** In a three-row directory, Elm reports to Oak and Ash reports to Oak. Matching each child’s parent ID to a station ID yields two pairs, Elm–Oak and Ash–Oak. A cross join of the directory with itself gives nine pairs.

**Your turn.** Return each child station name alongside its parent's name. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["Birch", "Aster"], ["Cedar", "Aster"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Give the same table two different roles.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Add a child of Birch. Predict the additional pair.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
