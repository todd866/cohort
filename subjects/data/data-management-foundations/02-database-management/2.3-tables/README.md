# 2.3 · Tables

## Create the AIModel table in MySQL

Keep your work in [sql/AIModel.sql](sql/AIModel.sql). Open it in Devin and press **Ctrl+Shift+Enter** to run all statements. If prompted, choose **Ebbifold practice** and the `practice` database. Your final `SELECT` displays the rows. After creating and populating the table once, select just the `SELECT` statement and press **Ctrl+Enter** to view the rows again.

| Column | Requirement |
| --- | --- |
| `ID` | A whole number |
| `ModelName` | Variable-length text, up to 100 characters |
| `ReleaseDate` | A calendar date |
| `Accuracy` | An exact decimal with five digits total and two after the decimal point |

Use `SHOW COLUMNS FROM AIModel;` in a MySQL query tab to inspect the table MySQL created. Compare the column names and types with the requirements. If MySQL reports a syntax error, check the parentheses around your column definitions and the commas between them.

This original practice was proposed by ChatGPT. OpenAI Codex wrote the exercise guide. The learner wrote the SQL in `AIModel.sql`.

## Inspect an existing table in MySQL

**Objective.** Return the column names of reading in declaration order. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 2, §2.3, chapter PDF p. 17. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A row value is data. A column name describes where a value belongs.

**Your turn.** Return the column names of reading in declaration order. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[["id"], ["station_id"], ["volts"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Use column metadata and its ordinal position.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** How would adding a units column affect this result?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
