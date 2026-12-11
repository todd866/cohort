# Build a mathematical trace for a sensor decision

**Objective.** Use sets, functions, vector and matrix notation, a frequency estimate and a logical rule to explain a decision from original data. E077 competency 4300.1.3, assessment overview pp. 2–5, establishes this mathematical scope. The instrument below is invented.

A set records membership. A function maps an input to an output. Here a vector represents one row of channel readings and a matrix groups several rows in a fixed column order. A weighted score combines the coordinates in each row with weights in the same order. Estimate an event frequency by identifying which observations are eligible for the denominator. A Boolean rule connects the numerical score to an action. [OpenStax, College Algebra 2e, §3.1 Functions and Function Notation](https://openstax.org/books/college-algebra-2e/pages/3-1-functions-and-function-notation) and [Introductory Statistics 2e, §3.1 Terminology](https://openstax.org/books/introductory-statistics-2e/pages/3-1-terminology) (accessed 2026-12-09).

**Worked example.** A single-channel row contains 3, and its only weight is 2. The score is 6. Appending a reading from a different channel requires a corresponding weight and a declared column order.

**Paper first.** An instrument offers channels `{"red", "blue", "green"}`; a second instrument offers `{"green", "blue"}`. Circle the channels they share. With the ordered columns `[blue, green]`, draw rows `[[1, 4], [3, 0]]` and weights `[2, 1]`. Predict both scores. Three reviewers report `[True, None, False]`. Estimate the proportion of flags among reports with a known decision. Use a rule that triggers only when a score reaches 4 and a review is confirmed. Trace both outcomes for the same score paired with different confirmations.

Open [starter.py](python/starter.py). Implement one contract at a time. Record why sets and ordered columns serve different jobs in the same system. From the repository root:

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/mathematics-practice/sensor-evidence/python
python -m unittest -v
```

A skipped test names the unfinished function. If a score fails, write the column names above both row and weight vector. If the frequency fails, mark missing reports before counting. [First Python session](../../../../../docs/toolchains/python.md).

<details><summary>First hint</summary>

Write the type and unit beside each intermediate result. Which objects can safely lose their order?

</details>

<details><summary>Second hint</summary>

Try a single known positive report and a missing report before using the three-row fixture.

</details>

**Teach back.** Explain how an independently chosen mathematical representation changes a concrete implementation decision. Invent an additional example with new values, trace it unaided, then cite a supporting source and distinguish the calculation you performed. Open [the independent variation](variation.md) later.

Original scenario, starter, hints and test fixtures by OpenAI Codex, 2026-12-09. Record your own hand trace, code, run output and explanation privately.
