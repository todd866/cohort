# Trace a generated claim to supporting evidence

E077 §3.3, generative AI ethical concerns. Reading: Chip Huyen, *AI Engineering* (O’Reilly, 2024 excerpt), ch. 10, context and guardrails, excerpt PDF pp. 2–8. NIST, *AI Risk Management Framework 1.0*, §3 Characteristics of Trustworthy AI. [NIST AI RMF](https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/) (accessed 2026-12-09).

A citation points to a source. Support requires checking whether the source actually entails the claim. A fluent unsupported statement can still be harmful. Give a reviewer a way to withhold a doubtful output.

**Worked example.** A generated catalog label says an item arrived in 1950 and cites a ledger that lists only its weight. The reference exists, yet it leaves the date unsupported.

**Make an artifact.** Make a two-column claim/evidence ledger for a fictional museum audio description. Mark which specific source line would justify each claim. Specify how an unsupported claim is shown to a curator and how a correction is documented.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/03-responsible-ai/3.3-evidence-and-generative-errors
python ../../check_trace.py
```

<details><summary>First hint</summary>

Ask what the source says about the exact noun, date and qualification in the claim.

</details>

<details><summary>Second hint, after trying again</summary>

An empty source and a mismatching source both fail the support test. Record their distinct causes.

</details>

**Teach back.** Would adding more citations necessarily improve the evidence ledger? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
