# Count errors and vary one threshold

Prerequisite: a binary decision from a score. Objective: predict the four counts and explain which error changes when a threshold moves. A **false positive** raises an alert for a negative case. A **false negative** misses a positive case. Precision asks how many alerts are positive. Recall asks how many actual positives you caught. The choice depends on who bears each error. [Google PAIR, *People + AI Guidebook*, User Needs + Defining Success, “Precision and Recall”, local PDF p. 22](https://pair.withgoogle.com/chapter/user-needs/).

**Worked example.** Two actual positives and one actual negative receive predictions yes, no, yes, respectively. One alert is correct, one positive is missed and one alert is unnecessary. In this example precision and recall are both 1/2, with different denominators.

**Paper first.** Open [observations.csv](python/observations.csv). Draw four boxes labeled TP, FP, TN and FN. Predict each count at threshold 0.5, including equality. Predict which boxes can change when you raise it to 0.7. Write the explanation before running the checks.

Open [starter.py](python/starter.py). In the adjacent `python/` directory run `python -m unittest -v`. A skip identifies an unfinished function. For a wrong count, trace the observation at the boundary. For an incorrect metric, label the two denominators on your drawing. [Python setup](../../../../../docs/toolchains/python.md).

<details><summary>Hint 1</summary>Compare the prediction with the known label for just one row.<details><summary>Hint 2</summary>When the threshold rises an alert can turn off. Look at the actual label of the alert that disappeared.</details></details>

**Teach back.** Choose an application where a missed alert costs more than a false alarm. Explain one limitation of choosing a threshold on these same six examples. For delayed practice, privately choose a new cutoff halfway between two scores and add one new labeled row. Predict its effect and write your explanation before testing.

## Transfer the check

After the independent teach-back, inspect agoge-forger’s [evaluation scorer](https://github.com/rmems/agoge-forger/blob/67c6df59e6946c7408ec9e20ca9fec6e14248c9c/src/agoge_forger/eval/score.py) and its [archived small-run metrics](https://github.com/rmems/agoge-forger/blob/67c6df59e6946c7408ec9e20ca9fec6e14248c9c/reports/granite-4.1-first-sft/rm760-code-repair-v1-rm760-20260914/g0-eval/g0-base/metrics.json). `score_arm` aggregates per-example verdicts. Choose two scored and one invalid example, predict a count and its denominator, then propose a separate test in that repository. Preserve its invalid-result policy. You own that change.
Original prompts, fixtures and tests by OpenAI Codex, 2026-12-09. You own your prediction, implementation, interpretation and teach-back. A passing scaffold check records implementation readiness.

Before checking your work, save the original prediction and a private notebook reference. Date your correction separately and record the help you actually used. The [daily study route](../../../../../docs/daily-study.md) shows how to keep both attempts.
