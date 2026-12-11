# 3.12 · Trace readings to a parent station

**Objective.** List reading ID, child station name and parent station name for readings whose station has a parent. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 3, §3.12, chapter PDF p. 87. The source section is “LAB - Select lesson schedule with multiple joins.” The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Ticket 41 refers to rack 7. Rack 7 belongs to room 2, named North. Following the ticket-to-rack and rack-to-room keys gives ticket 41, rack 7, North. Removing the room match eliminates that row from an inner join.

**Your turn.** List reading ID, child station name and parent station name for readings whose station has a parent. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[13, "Birch", "Aster"], [14, "Birch", "Aster"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Draw the two arrows and label both join conditions.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict the effect of adding one observation at Cedar.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
