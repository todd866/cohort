# 4.13 · First, second, and third normal form

**Objective.** Separate unit definitions from channel facts: create unit(code, description) and measurement(id, unit_code). Store ('V','volt') once and link measurements 1 and 2 to it. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.13, chapter PDF p. 105. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** If the description depends on a unit code, repeating the description in every observation introduces update anomalies.

**Your turn.** Separate unit definitions from channel facts: create unit(code, description) and measurement(id, unit_code). Store ('V','volt') once and link measurements 1 and 2 to it. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, "volt"], [2, "volt"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select measurement.id,unit.description from measurement join unit on unit.code=measurement.unit_code;
```

Run each of these separately. Each should fail.

```sql
insert into measurement values(3,'BAD');
```

<details><summary>First hint</summary>Change one description; identify how many canonical rows would need editing.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Introduce an instrument-dependent calibration and decide which table owns it.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
