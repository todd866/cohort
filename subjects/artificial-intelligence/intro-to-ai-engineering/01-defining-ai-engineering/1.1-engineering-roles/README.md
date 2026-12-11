# Who owns the next engineering decision?

The E077 lesson outline verifies §1.1 on related fields. Its full page body is unavailable. The original exercise draws on Chip Huyen, *AI Engineering: Building Applications with Foundation Models* (O’Reilly, 2024 excerpt), ch. 1, “The AI Engineering Stack,” excerpt PDF pp. 35–47.

Start with the distinction between a research question, a measurable data question and an engineering constraint. A team can need all three to ship a tool. An interface is the contract that connects two parts of the system.

**Worked example.** A library catalog team might ask whether a new method works, how often catalog records omit dates, and what the service should display when a date is missing. Those questions require different evidence.

**Make an artifact.** Draw three columns for those kinds of work. For a fictional instrument that labels handwritten box numbers, name two engineering duties, name a plausible source of preparation for each, and propose one way to keep the evidence current. Cite the specific documentation or syllabus you actually use. Sketch the handoff to the person who can stop deployment.

From the repository root, run the following in a terminal with Python 3.12 or newer. The checker shows the trace first, then saves your observation, reasoning and help used privately in this topic’s ignored `.attempts/` folder before giving feedback. Each retry writes a new entry. The numerical check covers the observation; the design decision is yours.

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/01-defining-ai-engineering/1.1-engineering-roles
python ../../check_trace.py
```

<details><summary>First hint</summary>

What decision changes if a hypothesis fails? What changes if a service times out?

</details>

<details><summary>Second hint, after trying again</summary>

A deployment check has a system boundary and an observable outcome. Give each duty an owner and a way to verify the result.

</details>

**Teach back.** Which of the three roles owns a new input-validation rule in your design, and whose evidence does that person need? Later close your notes and run `python ../../check_trace.py --variation` for a different trace. For an independent check use a fresh fixture without hints or AI.

Scenario, worked example, prompts, hints and fixture by OpenAI Codex, 2026-12-09. The learner owns their design, observed reasoning and explanation.
