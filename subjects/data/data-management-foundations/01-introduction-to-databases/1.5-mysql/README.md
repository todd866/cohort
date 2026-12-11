# 1.5 · MySQL

**Objective.** Use the local MySQL server to return its numeric major version as an integer. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 1, §1.5, chapter PDF p. 36. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Two SQL engines can store the same tables and expose different version functions. SQLite provides sqlite_version().

**Your turn.** Use the local MySQL server to return its numeric major version as an integer. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** One integer matching the server's major version (8 on MySQL 8.4).

<details><summary>First hint</summary>Read the first component of VERSION().<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Compare the client version with the engine reported inside a query.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
