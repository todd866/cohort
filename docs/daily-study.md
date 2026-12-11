# Daily study

From the repository root, open the engine project and start today's route.

```sh
cd python
uv run --locked python -m ebbifold.study daily
```

## Spend three minutes on paper

The route gives you fresh calculator-free arithmetic, estimation and algebra prompts for the date on your computer. Try mental multiplication, round two factors before estimating their product, then expand an expression. Give a prediction or a sentence about your reasoning for each answer. When you want feedback, reveal the checks.

```sh
uv run --locked python -m ebbifold.study warmup
uv run --locked python -m ebbifold.study warmup --reveal
```

## Work the lesson

Sketch four left rectangles under `f(x) = x²` on `[0, 1]`. Predict whether the rectangles give an underestimate or an overestimate and explain your choice. Open the Julia starter printed by `daily`. Try 4, 8 and 16 rectangles, changing only their number. Follow the test command from its reported working directory.

To save selected handwriting, run one command for the original. Supply your own notebook locator, a local scan, or both. The database keeps a copy of the selected file's bytes. The command returns an ID.

```sh
uv run --locked python -m ebbifold.study paper original --notebook "Notebook A, page 4"
uv run --locked python -m ebbifold.study paper original --file "path/to/selected-scan.png"
```

On another page, date your correction and explain the error in one sentence. Replace `1` below with the original's ID and the example text with your own. Each correction has its own dated record. Paper-only study uses just the notebook locator.

```sh
uv run --locked python -m ebbifold.study paper correct 1 --notebook "Notebook A, page 6" --error "My explanation of the error."
uv run --locked python -m ebbifold.study paper list
```

Use `--file` on a correction to preserve a second scan. Use `paper export 1 path/to/new-private-copy.png` to retrieve an attached original. The destination must be a new file. For another topic, append `--topic` and its stable exercise ID to `original`, `correct` and `list`. Store photos, notes and exports privately.

## Try an unseen variation

```sh
uv run --locked python -m ebbifold.study check
```

Work unaided for an independent baseline. The prompt asks for a width, area estimate, error direction and explanation. The program reserves that variation the first time it displays it. Type `quit` at the answer prompt to resume it later. If you used a language implementation, identify it when opening the check, for example with `--exercise E078-SEC2.1-RIEMANN-SUM-JULIA`. Paper needs no implementation ID.

Submit your answer, reasoning and actual help. Enter `none` only for work you did unaided. Identify anything an agent created or edited. By default the record covers derivation and interpretation. Add `--learner-role implementation` or `--learner-role teach_back` only for additional work you completed. The record credits the scaffold, fixtures and tests to the agent. Numeric checks assess the three answer parts. The written explanation and any additional work remain available for your own review.

After saving, the check identifies the first failed part and gives one next action. To see the calculation, substitute the issued item ID for `ITEM`. To use help, open a fresh variation as a linked assisted retry. Either submission retains its original attribution.

```sh
uv run --locked python -m ebbifold.study feedback ITEM --worked
uv run --locked python -m ebbifold.study check --retry ITEM
```

## Return on days 1, 7 and 30

```sh
uv run --locked python -m ebbifold.study plan
uv run --locked python -m ebbifold.study history
```

The first submitted independent attempt anchors the three calendar dates, including when its numeric answer was incorrect. An assisted submission before that baseline leaves the schedule open. On a due date, `check` opens the oldest outstanding retest. Use `check --day 7` to select a specific due retest. Each receives different givens for the same competency. A missed due date stays visible. The plan records each actual attempt date, outcome, help and whether it was late. A late or assisted attempt keeps the original due dates in place.

By default, study uses the existing private review database in your user-data directory. To practice the workflow with synthetic data, add `--db path/to/disposable.sqlite3` to each command (after `original`, `correct`, `list` or `export` for paper). The existing spaced-repetition scheduler remains available through `python -m ebbifold.review.learning_cli`. Its practice mode accepts one `hint` at a time. Supply `--worked-feedback` to request worked solutions after submissions.

The warm-up and variation prompts are original Codex-authored scaffolding. The Riemann checker reuses Ebbifold's exact-arithmetic visualization for the square function, then applies a vertical shift or reflection to the rectangle areas. The pilot uses competency `competency:e078:2.1:riemann-sums` from the course registry. The dated regression tests use synthetic attempts. Your real retention record begins with your own responses. [Course registry](../curriculum/catalog-202607.json) · [Retest requirements](https://github.com/rmems/ebbifold/issues/45)
