# Check whose mistakes a headline measure hides

E077 §3.1, core principles of responsible AI. NIST, *AI Risk Management Framework 1.0*, §3 Characteristics of Trustworthy AI. [NIST AI RMF](https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/) (accessed 2026-12-09).

A group-level error rate pairs errors with opportunities for error in that same group. An overall rate can conceal a difference. Fairness judgments also require context about harms and the people affected.

**Worked example.** Suppose a bell detector misses two of four soft bells and two of eight loud bells. The miss counts match, but the miss rates are one half and one quarter.

**Make an artifact.** Make an audit card for a fictional tactile-label reader. Pick two operating conditions, identify the affected person and give the person reviewing the system a concrete stop or adjustment rule. Do not infer a cause from the rate alone.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/03-responsible-ai/3.1-auditing-outcomes
python ../../check_trace.py
```

<details><summary>First hint</summary>

Circle the opportunities in each group.

</details>

<details><summary>Second hint, after trying again</summary>

Put the two rates side by side before pooling any records.

</details>

**Teach back.** Which further observation would help distinguish poor lighting from a mislabeled test set? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
