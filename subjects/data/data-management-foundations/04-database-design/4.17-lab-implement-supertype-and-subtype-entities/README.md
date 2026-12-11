# 4.17 · LAB - Implement supertype and subtype entities

**Objective.** Create meter(id, nickname) and optical(id, wavelength_nm). Store meter 10 'red', meter 11 'plain', and optical subtype 10 at 660 nm. Require each optical row to share one unique meter identity and reject orphan subtypes. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.17, chapter PDF p. 126. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row MySQL fixture](../../practice/mysql.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL.

**Worked example.** Keep fields shared by all equipment in the parent table and a wavelength only on optical equipment.

**Your turn.** Create meter(id, nickname) and optical(id, wavelength_nm). Store meter 10 'red', meter 11 'plain', and optical subtype 10 at 660 nm. Require each optical row to share one unique meter identity and reject orphan subtypes. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in Devin and follow the [MySQL setup and run steps](../../README.md#run-an-exercise-in-devin).

**Verify.** Expected `[[10, "red", 660], [11, "plain", null]]` (JSON rows, where null represents SQL NULL). After running your starter, run this in a query tab connected to the same database.

```sql
select meter.id,nickname,wavelength_nm from meter left join optical on meter.id=optical.id;
```

Run each of these separately. Each should fail.

```sql
insert into optical values(12,500);
insert into optical values(10,700);
```

For a second check, run the following fixture changes.

```sql
insert ignore into optical(id,wavelength_nm) values(null,500);
```

Then run this observation.

```sql
select count(*) from optical left join meter on optical.id=meter.id where meter.id is null;
```
Expected `[[0]]` (JSON rows, where null represents SQL NULL).

<details><summary>First hint</summary>Design a join that still shows the ordinary meter.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Add a different subtype on paper and identify the shared key.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
