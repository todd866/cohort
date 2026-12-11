# Synthetic review corpus

These fixtures exercise scheduling and provenance. The format and identifier
spellings preserve saved review records and release fingerprints. All 34 JSON
files are synthetic.

Run `uv run --locked --project engine pytest engine/tests/test_corpus.py`
from the repository root to exercise the admission suite.

See the [content license](../../../../LICENSE-CONTENT.md) for rights and
attribution.

To exercise the local synthetic review loop, run
`uv run --locked --project engine ebbifold-review --help`.
