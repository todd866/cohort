# Where the study materials live

The migration starts at `eb0ca2d21d289959e089e3aca4b9008a5222fea0`. The manifest identifies 11 exercises. The course shells, math window, studio scenes, source-ingestion tools and synthetic regression fixtures also have consumers. Paths below are repository-relative. Each move includes the starter, local hints, setup, fixtures and focused tests unless listed separately.

| Starting location | Destination or decision | Consumer to verify |
| --- | --- | --- |
| `labs/{python,rust,julia,sql,csharp,web}/exercises/calculus/ii/chapter-02/section-2.1/riemann-sums/` | Move each implementation to its own language folder in `subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/` | All six exercise IDs, build files, test working directories and opt-in hints |
| `labs/python/riemann-sums/lesson.json` | Move once to the shared topic | Catalog resource, math window tests, corpus guide and example IDs |
| `labs/python/solutions/e078_riemann_sum.py`, `labs/python/tests/test_{reference_solution,e078_riemann_sum}.py` | Move into the topic's Python workspace, retaining separate solution and test directories | Only the reference harness imports the solution |
| `labs/python/projects/gpu_energy`, `neuromorphic` and their respective test files | Move to Calculus II enrichment at `gpu-energy/python` and `single-neuron/python` | Applied manifest IDs, telemetry units, test loaders and trace contract |
| `labs/python/projects/casino` and its focused test | Move to `subjects/mathematics/probability/enrichment/behavioral-risk/python` | All four original starters, synthetic fixture and studio trace loader |
| `labs/python/{pytorch,cuda}` | Move isolated projects to Intro to AI Engineering enrichment (tensor/autograd) and Computer Architecture enrichment (vector addition) | Lockfiles, dependency isolation, resource locators, CPU/GPU gates and benchmark |
| `labs/csharp/courses/{e080,e084,e085}` | Move each course shell to its own software-engineering course enrichment | Original .NET project/test references and terminal builds |
| Language-index READMEs, project index and workspace setup | Link to topics and toolchain guides, retire superseded instructions after consumer checks | README routes, editor working directory and manifest working directory |
| `labs/manifest.json`, `curriculum/catalog-202607.json`, `schemas/` | Keep shared; update paths in the PR that moves each target | Dashboard, catalog admission, manifest gate, exercise/competency identity |
| `labs/python/attempt.example.json`, ignored `.attempts/` and local SQLite histories | Keep historical record shape and private attempts in place | Resolve the ID found in the original record, including the unsuffixed Python ID |
| `python/src/ebbifold/labs/riemann*.py`, `studio/` | Link the existing Tk window, SVG renderer and Manim sources from the shared lesson | Rectangle calculation, display, vector export, scene trace and manifest tests |
| `python/` | Move application, lockfile and golden tests together to `engine/` in a dedicated slice | Package import, wheel data, CLI/API, CI, coverage, policy, studio and docs |
| `open-content/calculus/`, `open-content/{usmle,modules}/`, licenses and dated provenance documents | Keep. Calculus is study content. The other two trees contain synthetic regression data used by the loaders, generator, corpus and parity tests | 34 regression JSON files, 12 Step 1-shaped questions, 4 baseline questions, 8 module questions and 12 cloze cards on the starting commit |
| `docs/ingestion/`, source index APIs and licensing/audit documents | Keep; link from authoring and source verification | Read-only ingestion, resource admission, private/public rights boundary |
| `hints-tmp` | Delete the tracked empty blob. No consumer or learner content; the three graded hint files in each workspace remain authoritative | `git ls-files --stage hints-tmp` and literal-name search on the starting commit |

## Identity during the move

The six retained IDs are `E078-SEC2.1-RIEMANN-SUM` (Python) and its `-RUST`, `-JULIA`, `-SQL`, `-CSHARP` and `-WEB` variants. They share `competency:e078:2.1:riemann-sums`; selecting a new language changes the implementation only. The visualization keeps `lab:e078:2.1:riemann-sums-python`. The remaining five starting IDs are `GPU-ENERGY-INTEGRATION`, `CASINO-PROBABILITY`, `NEUROMORPHIC-MATHEMATICS`, `E077-ENRICH-PYTORCH-TENSOR-AUTOGRAD` and `C952-ENRICH-CUDA-VECTOR-ADD`.

An exercise record can identify its implementation exactly. A study-session record that names only a bank item can establish its topic when the competency matches. Its language stays unspecified. Keeping these paths distinct protects both forms of history.

## Reproduce the baseline

From `python/` run `uv sync --locked --group dev` and `uv run --no-sync pytest -q`. The pre-move engine passed 338 tests on Windows. From the repository root run `python -m unittest discover -s labs/python/tests -v` for the lighter independent exercises. An unfinished learner function may skip a contract. Only an executed behavioral check verifies an implementation.
The pilot and course-shell .NET bin/ and obj/ directories on the starting commit contained generated dependencies, caches and machine paths. Rebuild each from its tracked .csproj with dotnet test. Removed outputs have no independent learner content.

## Where to study after the migration

The [four-course route](../../curriculum/README.md) opens the chapter guides. The [daily study dashboard](../daily-study.md) reads the same topic paths. All 11 starting exercise IDs still resolve. The additional Julia implementations have the IDs `CASINO-PROBABILITY-JULIA` and `NEUROMORPHIC-MATHEMATICS-JULIA`. Changing language preserves the topic. New chapter practice outside those 13 registered implementations lives beside its course guide.

| Starting artifact | Final destination or recovery |
| --- | --- |
| Standalone Riemann files and applied exercises | Shared topic/language directories listed above. The upstream Python starter and Julia setup README were rewritten in place at their destination to teach the existing contracts. |
| Root Python application and tests | [engine](../../engine). Its default review CLI/API locate the synthetic corpus there. The dashboard reader and routes replace the two old dashboard modules under the same import names. |
| Six language index directories | Lightweight links remain for old bookmarks, manifest workspace names and independent discovery tests. The original private attempt example stays under `labs/python/`. |
| Original energy README | [Energy lab and private portfolio handoff](../../subjects/mathematics/calculus-ii/enrichment/gpu-energy/README.md). Its Python guide and fixtures are beneath the same topic. |
| Tracked .NET intermediates | 376 files in `bin/` and 160 in `obj/` were present in the starting tree. The retained project files regenerate binaries and intermediates through `dotnet test`. |
| Empty `hints-tmp` blob | Removed. The graded hints and deliberately opened reference solutions remain at the topic. |
| Historical regression data and attributes | The 34 synthetic fixture records regenerate with identical JSON content. License notices, inherited credits and immutable scheduler golden fixtures remain. |

The first Julia session and a legacy SQLite history both lead to the same Riemann topic. A record with an explicit Julia exercise ID opens the Julia starter. An old bank record that identifies only a competency keeps its language unspecified. Synthetic timed checks and disposable learner implementations verify behavior. Actual paper work, explanation and timed retention are private learner evidence.

The [private teaching handoff](../../studio/riemann-handoff.md) runs the interactive window and a Manim preview with the same square function, interval, rule and three partition counts. The silent preview can be reproduced before anyone records narration.
