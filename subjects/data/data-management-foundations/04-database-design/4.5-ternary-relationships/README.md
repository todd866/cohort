# 4.5 · Ternary relationships

**Objective.** Create calibration(station_id, technician, instrument) and store (1,'Jo','T'), (1,'Jo','Q'), (2,'Jo','T'). Require the full triple to be unique. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.5, chapter PDF p. 34. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Who used which tool at which bench is one fact; separate pairs can lose the association among all three.

**Your turn.** Create calibration(station_id, technician, instrument) and store (1,'Jo','T'), (1,'Jo','Q'), (2,'Jo','T'). Require the full triple to be unique. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, "Jo", "T"], [1, "Jo", "Q"], [2, "Jo", "T"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select * from calibration;
```

Run each of these separately. Each should fail.

```sql
insert into calibration values(1,'Jo','T');
```

For a second check, run the following fixture changes.

```sql
insert into calibration values(1,'Kay','T');
```

Then run this observation.

```sql
select * from calibration;
```
Expected `[[1, "Jo", "T"], [1, "Jo", "Q"], [2, "Jo", "T"], [1, "Kay", "T"]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Check which of the three values can repeat independently.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Try describing the example with three lists of pairs. Which combinations become ambiguous?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
