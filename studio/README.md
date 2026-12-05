# Ebbifold Manim studio — mathematical animation pipeline

Isolated, Windows-compatible studio for producing narrated mathematics
videos. Runs independently of the dashboard and the core python package.

## Setup

```
cd studio
uv venv --python 3.12 .venv
uv pip install --python .venv/Scripts/python.exe -r requirements-lock.txt pytest
```

`requirements-lock.txt` is the install source of truth; the dependency
ranges in `pyproject.toml` must always include the locked versions. When
upgrading, regenerate the lock (`uv pip compile pyproject.toml -o
requirements-lock.txt` or equivalent) and commit both together.

The virtualenv and all render output stay out of git.

## Prerequisites

- **ffmpeg** — required by manim for final encoding. Nothing is needed on
  PATH: `imageio-ffmpeg` ships a binary, and `ebbifold_studio/render.py`
  copies it into `.venv/ffmpeg-bin/ffmpeg.exe` automatically on first
  render. If you prefer a system ffmpeg, install one and it takes
  precedence on PATH.
- **LaTeX (MiKTeX on Windows)** — only for typeset equations (`MathTex`).
  The shipped scenes use plain Unicode text so everything renders without
  it. Install MiKTeX when you want real typesetting; swap `Text` for
  `MathTex` in scene code afterward.

## Render commands

Preview (fast, 480p15):

```
.venv/Scripts/python -m ebbifold_studio.render ebbifold_studio/scenes/casino_house_edge.py CasinoHouseEdge -ql
```

Final quality (1080p60):

```
.venv/Scripts/python -m ebbifold_studio.render ebbifold_studio/scenes/casino_house_edge.py CasinoHouseEdge -qh
```

SVG/PNG export: manim renders stills with `--format png` or `--format svg` —
useful for worksheet figures and thumbnails. Stills rendered by invoking
manim directly are outside the manifest guarantee (no provenance record,
no ffmpeg shim) — only MP4s rendered through `ebbifold_studio.render`
carry manifests. Silent MP4 output is the default; audio is muxed later
in your editor, alongside your own narration.

## What renders here

- `scenes/casino_house_edge.py` — FIRST PRODUCTION TARGET: why the house
  tends to win. Structured in narration-ready sections (hook / bet / odds
  gap / expectation / long run). Scaffold only — the mathematical animation
  logic is yours to write or adapt.
- `scenes/demo_riemann.py` — pipeline demo: function plot + rectangles.
- `scenes/demo_random_walk.py` — pipeline demo: trace import + time series.

Reusable components (`components.py`): styled axes, measured-data trace
curves, Riemann rectangle bars, walk polylines — distribution and histogram
scenes compose from the same primitives. Trace importers (`traces.py`)
accept the lab contracts: `time_s,power_w` CSV, bankroll JSON/CSV, spike
trains — the same files your simulations export. The studio is reusable for
the planned gambler's-ruin, sportsbook-margin, prediction-market,
gambling-harm, gaming/AI-electricity, and artificial-neuron videos.

## Render manifests

Every render through `render.py` writes a JSON manifest under
`renders/manifests/` recording the scene, quality, inputs, output, and
timestamps. Pass trace inputs explicitly so provenance is complete:
`... CasinoHouseEdge -ql --input path/to/trace.csv`. Export workflows
will require a valid manifest (planned — the enforcement gate ships with
the export workflows, not this PR); artifacts without provenance do not
leave the machine.

## Ownership boundary

The pipeline, components, importers, and manifests are agent-maintained
infrastructure. Scene mathematics, the selection of results, and all
narration are yours. The studio never publishes anything: renders stay in
the gitignored `renders/` until you export them deliberately.

## Tests and verification

```
.venv/Scripts/python -m unittest discover -s tests
```

covers trace importers, manifest lifecycle, and scene importability. The
render smoke verification is a real `-ql` render of the demo scenes — run it
once per machine after setup.
