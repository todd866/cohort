# Open educational content

The [Calculus II corpus](calculus/README.md) contains the E078 study items. From `engine/`, run `uv run --locked python -m ebbifold.review.learning_cli --audit` to inspect its coverage. The [course registry](../docs/course-registry.md) connects practice to topics. Private source files, Knowt materials and learner records belong in their respective private workspaces.

## Synthetic regression fixtures

The historical paths `usmle/` and `modules/` supply a domain-neutral regression corpus for the admission, release, review and scheduler tests. The [retirement inventory](../docs/inventory/medical-retirement.md) records which inherited materials were retired and why these paths remain. There are 34 JSON fixtures, including 12 question records, 4 baseline members, 8 module questions and 12 cloze cards. The question and release manifests, module metadata and source registry must agree on their fingerprints.

From `engine/`, run `uv run --locked pytest -q tests/test_corpus.py` to check admission. Run `uv run --locked ebbifold-review --help` to try the regression review loop. To reproduce the generated fixtures in a disposable checkout, run `uv run --locked --project engine python scripts/generate_synthetic_corpus.py` from its root. Compare the resulting two directories with Git.

The repository [content license](../LICENSE-CONTENT.md) and [license audit](../docs/licensing/audit.md) preserve inherited credits and per-source terms. The registry records each source's rights and evidence. Admission and release enforce the recorded evidence. Private manuals, commercial questions and proprietary deck wording stay outside the public corpus.
