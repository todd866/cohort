# Trace a count across a loop

A browser and its JavaScript console. Keep a paper trace beside the editor. A loop visits values one at a time. An accumulator stores what has been counted so far. In a series of four readings, count the readings that meet a condition by updating the tally after each visit.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.6 (Loops), chapter PDF p. 44. 

## Your attempt

Write countWarm(readings), counting values at least 20. The input harness already converts a comma-separated list into numbers and turns blank input into an empty list. Predict the tally after each value in 18,20,22,19. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.6-trace-a-count-across-a-loop/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Make a table with one row per input and a separate running-count column. Include the empty list.

<details>
<summary>Second hint after another attempt</summary>

Test the four-reading case, a list with no warm readings, an empty list and repeated boundary values.

</details>
</details>

## Check and explain

Test the four-reading case, a list with no warm readings, an empty list and repeated boundary values. From the course directory run `npm test -- 8.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why should the tally reset when you press Run again with a different list? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Implement an independent counter for drops below a new threshold; trace a different input list first. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
