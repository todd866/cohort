# Check who can finish the interaction

E077 §4.1, human–AI interaction and societal impacts. Design reference: [Google PAIR, User Needs + Defining Success](https://pair.withgoogle.com/chapter/user-needs/) (accessed 2026-12-09).

A useful intervention changes a person’s ability to complete a task. Count access and completion separately. A team can also examine whether people can choose or override a suggestion.

**Worked example.** If six people see an assistant and only four can reach the confirmation control by keyboard, exposure alone overstates access to the full interaction.

**Make an artifact.** Storyboard three screens for a fictional reading-room assistant. Give the person a way to reject an incorrect room suggestion. Mark a point where the interface excludes someone and sketch an equivalent route. Measure one benefit and one burden.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/04-human-and-societal-dimensions/4.1-access-and-agency
python ../../check_trace.py
```

<details><summary>First hint</summary>

Choose who is attempting the action and what counts as completion.

</details>

<details><summary>Second hint, after trying again</summary>

Trace the whole action for a person using a different input method.

</details>

**Teach back.** Who has authority to correct a recommendation, and what extra work does the interface place on them? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
