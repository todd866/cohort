# Close the feedback loop with an accountable decision

E077 §4.2, human oversight and feedback. Read Chip Huyen, *AI Engineering* (O’Reilly, 2024 excerpt), ch. 10, feedback extraction, design and limitations, excerpt PDF pp. 26–44. [Google PAIR, Feedback + Control](https://pair.withgoogle.com/chapter/feedback-controls/) (accessed 2026-12-09).

A report becomes actionable when a responsible person can inspect it and choose an intervention. Silence is ambiguous. People who volunteer feedback can differ from those who leave the workflow.

**Worked example.** A user flags an incorrect shelf label. A curator can confirm the source and restore the label. Recording a flag alone does not restore anything.

**Make an artifact.** Draw a feedback log for a volunteer transcription service. Show who can flag an error, who can verify it, and who can reverse a publication. Specify when the reporter hears back. Give one reason that the loudest group might be unrepresentative.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/04-human-and-societal-dimensions/4.2-feedback-and-oversight
python ../../check_trace.py
```

<details><summary>First hint</summary>

Follow one specific report across the log.

</details>

<details><summary>Second hint, after trying again</summary>

Distinguish receipt, review, decision and communication of that decision.

</details>

**Teach back.** Which assumption would fail if only experienced users sent feedback? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
