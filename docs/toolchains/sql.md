# Your first SQLite session

Install the SQLite 3 command-line shell for interactive work and Python 3.12+ for the checks. From a terminal at the repository root start a disposable in-memory database.

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/sql
sqlite3 --version
python --version
sqlite3 :memory:
```

At the SQLite prompt enter these statements in order. Expected output follows the corresponding command.

```text
sqlite> SELECT 2 * 4;
8
sqlite> .read fixtures/schema.sql
sqlite> .read fixtures/seed.sql
sqlite> .tables
scenarios
sqlite> .read queries/01_partition_width.sql
sqlite> .quit
```

Each `.read` executes a file in this session. The starter query initially contains only comments and prints nothing. SQL statements end with a semicolon. Dot commands take no terminator. If you see a continuation prompt after a complete SQL expression, finish it by entering `;`. Closing the in-memory connection clears its data. [SQLite CLI, dot commands and starting the program](https://www.sqlite.org/cli.html) (accessed 2026-12-09).

Open [queries/01_partition_width.sql](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/sql/queries/01_partition_width.sql). From a fresh terminal in the same directory run `python tests/run_tests.py`. The harness uses Python's built-in SQLite, recreates the fixtures, and skips each comment-only query. Each implemented query must produce the expected rows.

First-session instructions and sample commands by OpenAI Codex, 2026-12-09. You own the exercise implementation and explanation.
