# SQL lab workspace

SQL exercises express the same mathematics declaratively: recursive CTEs for
generated series, joins and aggregation instead of loops. Fixtures are plain
SQL text — no binary databases in git; the harness rebuilds them in memory.

## Quickstart

```
cd exercises/calculus/ii/chapter-02/section-2.1/riemann-sums
python tests/run_tests.py
```

The harness uses only the Python standard library (`sqlite3`). Comment-only
query files are learner stubs and report as skips; wrong queries fail.
Implement `queries/01..04.sql` yourself — hints in `hints/` reveal one level
at a time.

## Tooling

- Any sqlite3 driver works; the fixture is engine-agnostic standard SQL
  (recursive CTEs, window-free).
- JetBrains DataGrip: open the exercise directory as a project and attach any
  sqlite data source for interactive experimentation.
