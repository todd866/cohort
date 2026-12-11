# 4.8 · Supertype and subtype entities

**Objective.** Model a refrigerated station subtype as chilled(id, target) with its ID referencing station. Add only Birch with target 4. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.8, chapter PDF p. 54. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Subtype properties apply to some members of the parent type. A subclass row inherits identity from its parent row.

**Your turn.** Model a refrigerated station subtype as chilled(id, target) with its ID referencing station. Add only Birch with target 4. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[2, "Birch", 4.0]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select chilled.id,station.name,target from chilled join station on chilled.id=station.id;
```

Run each of these separately. Each should fail.

```sql
insert into chilled values(99,3);
insert into chilled values(2,7);
```

For a second check, run the following fixture changes.

```sql
insert ignore into chilled(id,target) values(null,5);
```

Then run this observation.

```sql
select count(*) from chilled left join station on chilled.id=station.id where station.id is null;
```
Expected `[[0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>A separate, unrelated ID would permit a subtype with no parent.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** What changes when Cedar also gains a cooler?

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
