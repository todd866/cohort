# Decide which data an audit actually needs

E077 §3.2, data ethics and risk. NIST, *AI Risk Management Framework 1.0*, §3 Characteristics of Trustworthy AI. [NIST AI RMF](https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/) (accessed 2026-12-09).

A purpose statement names the question the data must support. Minimization ties every collected field to that purpose. Access and retention decisions matter even for an accurate model.

**Worked example.** To count broken library scanners by week, a scanner identifier and week might suffice. Keeping a visitor’s address would need a separate justification.

**Make an artifact.** Sketch a release table for an accessibility counter. Mark raw fields, derived fields, who may view them and when they expire. Invent a suppressed field and explain what question can still be answered. All records here are fictional.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/03-responsible-ai/3.2-data-minimization
python ../../check_trace.py
```

<details><summary>First hint</summary>

Write the permitted purpose at the top of the page.

</details>

<details><summary>Second hint, after trying again</summary>

For each proposed field, cross it out and ask which named calculation stops working.

</details>

**Teach back.** What evidence would justify retaining an extra field, and who may approve it? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
