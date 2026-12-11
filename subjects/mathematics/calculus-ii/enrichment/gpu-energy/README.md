# How much energy does a power trace represent?

Start after [Riemann sums](../../02-integration/2.1-riemann-sums/README.md). This Calculus II enrichment project applies accumulation to telemetry. Start in [Python](python/README.md), which includes the existing CSV reader, synthetic trace and offline tests.

**Vocabulary.** A power sample reports a rate in watts. The horizontal axis records seconds, so the area between two readings has units of watt-seconds, or joules. A trapezoid approximates the change between successive samples with a line. Its two vertical sides can have different heights. [OpenStax, Calculus Volume 2, §3.6 Numerical Integration](https://openstax.org/books/calculus-volume-2/pages/3-6-numerical-integration) and [BIPM, SI Brochure, table 4](https://www.bipm.org/en/publications/si-brochure) (accessed 2026-12-09).

**Worked example.** At a constant 6 W for 3 s, the sketch is a rectangle covering 18 J. If a logger records several readings during those same three seconds, the total duration still spans three seconds.

**Your attempt.** Sketch samples at 0, 2 and 5 seconds with readings of 4, 4 and 10 W. Predict which interval contributes more energy. Open [starter.py](python/starter.py) and implement `trapezoid_integral` and the energy-unit functions. Work in `python/` and run `python -m unittest discover -s tests -v`. A failure on the irregular-spacing case is a cue to label both time gaps on paper. Open [one hint](python/hints/level-1.md) only after your first attempt.

**Local portfolio candidate.** Ask how long the session lasted and what peak power the reproducible [synthetic session](python/fixtures/synthetic_session.csv) records. It has 61 readings from 0 to 600 s in 10 s steps. Predict the elapsed duration and peak power privately. From `python/`, run `uv run --no-project --python 3.12 python io.py fixtures/synthetic_session.csv`. The fixture inspection prints `samples=61 duration_s=600 peak_w=260`. Make a private copy with its final timestamp changed, rerun the command with that file, and explain which outputs change. As a separate energy extension, implement the integration and predict the total in joules. For the integration contracts run `uv run --no-project --python 3.12 python -m unittest discover -s tests -v`. The checked-in CSV and Python standard library are sufficient. The input-loading and CSV round-trip checks run immediately. The fixture integration check activates when you implement `energy_joules`.

<details>
<summary>Compare your completed run with the fixture check</summary>

For this synthetic trace the trapezoid total is 72,600 J (20.1667 Wh rounded). The fixture check uses six decimal places for joules. It is a numerical target for this single trace. Store your own code, result, plot and notes privately in an ignored `.attempts/` directory. The Codex-authored check proves the scaffold; record an unaided explanation of your sampling assumption and one limitation before presenting the project.

</details>

**Stop and teach back.** How would a gap in time between two readings affect the area attributed to that interval? For a delayed independent check open the [variation](variation.md) after saving your first work. OpenAI Codex wrote this guide and the paper examples on 2026-12-09. The existing fixture and checks came from the applied lab. You own the implementation and any observed measurements.
