# 4.11 · Implementing relationships

**Objective.** Create service(station_id, day) as a bridge with unique pairs and an enforced station parent. Store (1,3), (2,3), (1,4). Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 4, §4.11, chapter PDF p. 84. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** Station 6 received service on days 2 and 5. Station 9 also received service on day 2. The bridge therefore has three rows, with two distinct station IDs and two distinct days. A repeat service entry for station 6 on day 2 would duplicate a pair.

**Your turn.** Create service(station_id, day) as a bridge with unique pairs and an enforced station parent. Store (1,3), (2,3), (1,4). Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Open `python -m sqlite3 .attempts/practice.sqlite3` for interactive work. At each new SQLite prompt, enter `PRAGMA foreign_keys=ON;`, then `PRAGMA foreign_keys;` and confirm it returns `1`. Exit with `.quit`.

<details><summary>First hint</summary>Protect the pair's uniqueness without forbidding either value from repeating.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Predict which attempt violates the relation when a day repeats.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
