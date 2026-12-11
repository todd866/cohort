# 5.2 · Single-level indexes

**Objective.** Inspect EXPLAIN for a lookup by volts, add an index named by_volts on reading(volts), then compare both plans and verify the result rows. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 5, §5.2, chapter PDF p. 12. Only the heading was available in the printed source. This independent exercise uses MySQL.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** A phone directory ordered by surname helps a surname lookup. An index similarly offers another access path at a storage and write cost.

**Your turn.** Inspect EXPLAIN for a lookup by volts, add an index named by_volts on reading(volts), then compare both plans and verify the result rows. Predict the reading IDs returned by a 12 V lookup. In your SQL, also save that lookup as a view named `lookup_result` with one column named `id`. The checker reads your view before and after two new observations. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Reading IDs 13 and 14. The index by_volts covers volts. After running your starter, run this in a query tab connected to the same database.

```sql
SELECT id FROM lookup_result;
SHOW INDEX FROM reading WHERE Key_name='by_volts';
```

For a second check, run the following fixture changes.

```sql
insert into reading values(15,1,12);
insert into reading values(16,1,3);
```

Then run this observation.

```sql
select id from lookup_result;
```
Expected `[[13], [14], [15]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Inspect possible_keys and key in EXPLAIN. MySQL may still scan this tiny fixture. A four-row timing is not a speed benchmark.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Try a lookup by station_id. Does the voltage index serve the new predicate?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
