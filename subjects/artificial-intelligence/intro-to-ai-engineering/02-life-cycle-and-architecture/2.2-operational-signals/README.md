# Decide what a change in traffic can tell you

E077 §2.2, operational realities. Reading: Chip Huyen, *AI Engineering: Building Applications with Foundation Models* (O’Reilly, 2024 excerpt), ch. 10, monitoring and observability, excerpt PDF pp. 17–24.

A shift in observed inputs can be detected before labels arrive. To learn whether decisions became less accurate, collect outcomes. A rate compares counts with the population that could have generated them.

**Worked example.** Five missing scans in a batch of ten and ten missing scans in a batch of one hundred indicate different missing rates despite the larger second count.

**Make an artifact.** Create a monitoring note for a mailroom scanner. Draw two windows labeled with requests, missing fields and verified wrong routings. Choose one signal to alert on and one action the operator can take before labels arrive.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/02-life-cycle-and-architecture/2.2-operational-signals
python ../../check_trace.py
```

<details><summary>First hint</summary>

Write each measurement with its denominator.

</details>

<details><summary>Second hint, after trying again</summary>

A rise in missing input is evidence about the inputs. Name what additional labels would test performance.

</details>

**Teach back.** Which part of your note is directly observed and which is a hypothesis? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
