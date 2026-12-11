# Design around the decision a person actually makes

E077 §1.2, Development Fundamentals. The problem-framing and success-criteria reading is Google PAIR, *People + AI Guidebook*, “User Needs + Defining Success.” [PAIR chapter](https://pair.withgoogle.com/chapter/user-needs/) (accessed 2026-12-09).

Start with a user, a decision and the next action. A success measure states what observation counts, the population eligible to contribute, and a time window. A constraint can make an otherwise promising design unusable.

**Worked example.** To test a studio-room finder, count requests that lead to a usable reservation. Ten page views from one person could still correspond to zero reservations.

**Make an artifact.** Design a paper acceptance card for an offline parts finder used with gloves. Name one physical constraint, an observable success measure and a simple baseline. Record how a correct part shown too late should count.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/01-defining-ai-engineering/1.2-development-fundamentals
python ../../check_trace.py
```

<details><summary>First hint</summary>

Distinguish displaying a result from finishing the person’s task.

</details>

<details><summary>Second hint, after trying again</summary>

Write one sentence beginning ‘Out of all eligible requests…’ and specify the time allowed.

</details>

**Teach back.** Which design decision would change if the time allowance were cut in half? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
