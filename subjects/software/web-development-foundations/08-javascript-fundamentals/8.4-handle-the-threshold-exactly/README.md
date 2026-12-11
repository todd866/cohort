# Handle the threshold exactly

A browser and its JavaScript console. Keep a paper trace beside the editor. A comparison divides inputs into groups. If equipment is cleared for loads of at most 8kg, the boundary value is an important test because both sides look plausible.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.4 (Conditionals), chapter PDF p. 20. 

## Your attempt

Write classify(load) for a scale that displays Check when load is at least 10 and Ready below 10. Predict the state at 9, 10 and 11 before editing. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.4-handle-the-threshold-exactly/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Mark the threshold on a number line and put the boundary in exactly one group.

<details>
<summary>Second hint after another attempt</summary>

Try 9, 10 and 11 in the browser. Pay particular attention to the middle case.

</details>
</details>

## Check and explain

Try 9, 10 and 11 in the browser. Pay particular attention to the middle case. From the course directory run `npm test -- 8.4`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

If the rule changed to greater than 10, which one of your recorded examples would change? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a queue counter with a warning at a different inclusive threshold. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
