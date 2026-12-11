# SQL variant — E078 section 2.1 Riemann sums

After making your prediction in the [shared lesson](../README.md), follow [your first SQLite session](../../../../../../docs/toolchains/sql.md) for setup, an example and the focused check.

The same mathematics as the Python pilot, expressed declaratively: generate
partitions with recursive CTEs and aggregate rectangle areas in SQL.

## Layout

- `fixtures/schema.sql` + `fixtures/seed.sql` — deterministic scenarios
  (rebuilt in memory on every test run; no binary database in git).
- `queries/01..04.sql` — learner-owned query files (stubs; write them yourself).
- `tests/run_tests.py` — standard-library-only harness.
- `hints/level-{1,2,3}.md` — graduated hints; reveal one at a time.

## Run

```
python tests/run_tests.py
```

from this directory. Comment-only query files skip; a wrong query fails.

<details>
<summary>Reveal fixed check values after your attempt</summary>

Cross-checked against the verified Python reference implementation:
width 2.0 for [2, 8] with n = 3; boundaries 2, 4, 6, 8; f(x) = x over
[1, 5] with n = 4 gives left 10, right 14, midpoint 12 (exact for a linear
integrand).

</details>
