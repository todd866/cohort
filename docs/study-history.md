# Opening a saved exercise

From the engine project directory, look up the same exercise ID after moving the checkout or changing editors.

```sh
uv run --locked python -m ebbifold.study exercise E078-SEC2.1-RIEMANN-SUM-JULIA
uv run --locked python -m ebbifold.study history
```

Open the reported `starter` from the repository root. Run `test_command` from `working_dir`. Use the first command with `E078-SEC2.1-RIEMANN-SUM` for the original Python implementation.

The history command reads the local review database. To inspect a disposable database or a single private lab record, choose one of these forms and supply your own path.

```sh
uv run --locked python -m ebbifold.study history --db path/to/review.sqlite3
uv run --locked python -m ebbifold.study history --attempt-file path/to/attempt.json
```

The output includes the saved record, current topic and any recorded implementation. An older review can identify a topic through its recorded competency even when its item ID is absent from the exercise manifest. A record with neither an exercise match nor a competency match remains visible with an empty topic list. Private lab JSON uses `exercise_id`; the output reports `resolved: false` for an unregistered implementation. Historical dates, help and answers stay in the original local record.
