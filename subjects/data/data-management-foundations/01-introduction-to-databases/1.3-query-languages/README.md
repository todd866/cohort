# 1.3 · Query languages

**Objective.** Ask SQLite for the names of stations whose ID exceeds 1. Source of topic order: WGU, *Data Management – Foundations*, zyBooks WGUD426Databasesv3, chapter 1, §1.3, chapter PDF p. 19. The section locator establishes the topic. The example and task below are original.

**Before you start.** Read the [four-row fixture](../../practice/schema.sql). Draw one box per table and an arrow from each foreign key to its parent. A row represents one station or one reading. Empty measurements are stored as SQL NULL. [SQLite language reference, accessed 2026-12-09](https://sqlite.org/lang.html).

**Worked example.** A catalog request might ask for titles after item 10. A declarative query describes the matching set.

**Your turn.** Ask SQLite for the names of stations whose ID exceeds 1. Predict the affected rows, columns or constraints on paper first. Open [starter.sql](sql/starter.sql) in any editor. From its `sql/` directory:

```sh
python ../../../practice/lab.py fixture
python ../../../practice/lab.py reset
python ../../../practice/lab.py check
```

`fixture` verifies the input. `reset` rebuilds the local disposable database. `check` runs your SQL against fresh input; exit 2 means unfinished. Use `python -m sqlite3 .attempts/practice.sqlite3` to explore interactively. Each new SQLite connection starts with its own settings. Enter `PRAGMA foreign_keys=ON;` and confirm `PRAGMA foreign_keys;` prints 1 before testing a relationship. Enter `.quit` to exit.

<details><summary>First hint</summary>Check the boundary at id 1.<details><summary>One more hint after a retry</summary>Work through the first two relevant rows by hand. Write their keys and the exact output columns before generalizing.</details></details>

**Teach back.** Explain the effect of one changed row on your result or constraint. Stop when your explanation predicts the check. **Later variation.** Change the condition to include the boundary and predict the difference.

Original practice, worked example, fixture and contract by OpenAI Codex, 2026-12-09. The learner writes the query, prediction and explanation.
