# 4.10 · Implementing entities

**Objective.** Implement technician(id, display_name) with stable integer identity and a required name. Every stored row needs a non-NULL integer ID. Use MySQL's AUTO_INCREMENT if you want an omitted ID to be assigned automatically. Add (1,'Kay') and (2,'Kay'). Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.10, chapter PDF p. 70. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Different people can share a display name. Using it as their only identity would collapse two people.

**Your turn.** Implement technician(id, display_name) with stable integer identity and a required name. Every stored row needs a non-NULL integer ID. Use MySQL's AUTO_INCREMENT if you want an omitted ID to be assigned automatically. Add (1,'Kay') and (2,'Kay'). Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[1, "Kay"], [2, "Kay"]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select * from technician;
```

Run each of these separately. Each should fail.

```sql
insert into technician values(2,'May');
insert into technician values(3,null);
insert into technician values('not-an-integer','May');
```

For a second check, try an insert with a missing ID. With an automatically generated ID it should succeed. Otherwise it should fail. Then verify every stored ID is present.

```sql
insert into technician(id,display_name) values(null,'May');
```

Then run this observation.

```sql
select count(*) from technician where id is null;
```
Expected `[[0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>A repeated name should survive while a repeated ID should fail.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Which rule would change if a badge number became available?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
