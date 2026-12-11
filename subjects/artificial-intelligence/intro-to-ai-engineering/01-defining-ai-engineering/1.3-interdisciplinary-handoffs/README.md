# Make a design handoff another person can act on

The E077 course outline verifies §1.3 on interdisciplinary foundations. The full lesson page is unavailable. Companion reading: Chip Huyen, *AI Engineering: Building Applications with Foundation Models* (O’Reilly, 2024 excerpt), ch. 1, planning AI applications and the AI stack, excerpt PDF pp. 28–47.

A handoff transfers a decision, the evidence behind it and the authority to act. User research and software integration supply different evidence about the same system.

**Worked example.** A field observer sees riders abandon a route suggestion. A systems engineer can trace response times. Put the two observations beside one another before choosing a remedy.

**Make an artifact.** Draw a four-person handoff for a workshop tool that labels spare parts. Someone must define an ambiguous label, test the interface, interview technicians and decide whether to release. For each arrow write the artifact, recipient and decision. Add a learning plan for a tool version change.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/01-defining-ai-engineering/1.3-interdisciplinary-handoffs
python ../../check_trace.py
```

<details><summary>First hint</summary>

A list of job titles leaves the recipient guessing what arrives.

</details>

<details><summary>Second hint, after trying again</summary>

For each arrow, ask whether the person at its tip has the evidence and authority for the next decision.

</details>

**Teach back.** Which handoff would fail first if the labeling rule changed tomorrow? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
