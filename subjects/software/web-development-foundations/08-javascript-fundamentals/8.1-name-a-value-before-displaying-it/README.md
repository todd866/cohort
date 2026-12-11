# Name a value before displaying it

A browser and its JavaScript console. Keep a paper trace beside the editor. A variable gives a value a reusable name. A string operation produces another string. For example, putting brackets around Pond yields [Pond] while preserving the original word.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.1 (Syntax and variables), chapter PDF p. 1. 

## Your attempt

Write labelFor(name) so the button displays Station followed by a space and the supplied name. Keep multiword names intact. Write two predicted results before opening the console. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.1-name-a-value-before-displaying-it/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Follow the raw input as it moves from the event handler into the parameter. Decide what belongs in the reusable result.

<details>
<summary>Second hint after another attempt</summary>

Try Fen and North Gate and observe the exact words and spacing.

</details>
</details>

## Check and explain

Try Fen and North Gate and observe the exact words and spacing. From the course directory run `npm test -- 8.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which part of the display stays constant and which part changes with input? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Implement a separate specimen-label function that adds a different prefix and preserves case. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
