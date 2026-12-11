# Route synthetic samples into review queues

**Objective.** Explain how a variable, decision, loop, parameter and two data structures cooperate in one small Python program. E077 competency 4300.1.2, assessment overview pp. 2–5, identifies these programming skills. This independent exercise uses an invented calibration queue. Language reference: [Python 3.12, control flow](https://docs.python.org/3.12/tutorial/controlflow.html) and [data structures](https://docs.python.org/3.12/tutorial/datastructures.html) (accessed 2026-12-09).

A tuple holds one incoming pair. A list preserves the order of the pairs. A set can record identifiers encountered so far. A dictionary labels different outputs. A condition chooses the queue for one reading, while a loop processes the remaining pairs. Decide which structures you need and explain what would break if you substituted another one.

**Worked example.** Suppose two sealed envelopes arrive in order, labeled A and B. The first contains a value, the second is empty. Recording the empty envelope separately preserves evidence that B arrived. Discarding it entirely would lose that fact.

**Paper first.** A fictional instrument sends pairs of a tag and a reading: `[("P", 4), ("Q", None), ("P", 8), ("R", 5)]`. The rule accepts a first reading at least 5. Every other first reading goes to review. Later copies of any seen tag are recorded as duplicates. Draw a table with one row per arrival and predict all three output lists.

Write [starter.py](python/starter.py). Give the single-reading decision its own function, pass the threshold as an argument and update the result as you visit each pair. Add one comment explaining an ordering choice. In a fresh terminal:

```sh
cd subjects/artificial-intelligence/intro-to-ai-engineering/programming-practice/sample-routing/python
python starter.py
python -m unittest -v
```

The file declares the functions and exits. Unimplemented checks skip. An order failure suggests tracing the repeated tag before adjusting the comparison. After implementation run `python -i starter.py`, call `route_samples([("X", 6), ("Y", None)], 5)` and save your own output. Enter `exit()` to leave. [First Python session](../../../../../docs/toolchains/python.md).

<details><summary>First hint</summary>

Write the output keys on three separate lines and move one tag at a time.

</details>

<details><summary>Second hint</summary>

For a repeated tag, decide whether you even need to read its current measurement.

</details>

**Teach back.** Explain the roles of two structures, predict one different output when the threshold changes, and cite the documentation section supporting your choice. Write for a colleague who has never seen the fixture. For a fresh challenge open [the delayed variation](variation.md).

Original scenario, starter, hints and test fixtures by OpenAI Codex, 2026-12-09. Record your own hand trace, code, run output and explanation privately.
