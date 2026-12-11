# 4.1 · Entities, relationships, and attributes

**Objective.** Return each observation's identity and the identity of its station, in that column order. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.1, chapter PDF p. 1. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A reading has an identity and attributes. Its link to a station is a relationship rather than a second station entity.

**Your turn.** Return each observation's identity and the identity of its station, in that column order. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[11, 1], [12, 1], [13, 2], [14, 2]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Mark entity keys with circles on your sketch.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Add a station coordinate and decide which table owns it.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
