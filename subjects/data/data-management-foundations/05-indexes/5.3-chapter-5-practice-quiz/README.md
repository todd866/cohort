# 5.3 · Chapter 5 Practice Quiz

**Objective.** Create an index named by_station_voltage with station_id first and volts second. Predict which left-prefix lookup it supports. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 5, §5.3, chapter PDF p. 12. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A multicolumn directory sorted by city and then street is naturally suited to finding all streets in a city.

**Your turn.** Create an index named by_station_voltage with station_id first and volts second. Predict which left-prefix lookup it supports. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Position 1 is station_id and position 2 is volts. After running your starter, run this in a query tab connected to the same database.

```sql
SELECT seq_in_index, column_name FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='reading' AND index_name='by_station_voltage' ORDER BY seq_in_index;
```

<details><summary>First hint</summary>SHOW INDEX reports sequence within each index.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Swap the sort columns on paper and predict which lookup benefits.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
