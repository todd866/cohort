# Calculate a change in elevation

A browser and its JavaScript console. Keep a paper trace beside the editor. Subtraction gives a signed difference. A walk from 90 to 83 metres has a negative elevation change. A result can be zero when the two observations agree.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.3 (Arithmetic), chapter PDF p. 13. 

## Your attempt

Implement changeFrom(start, end), returning signed change in metres. The fixed start is 120 for this instrument. Predict the outputs for an ascent, descent and no change. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.3-calculate-a-change-in-elevation/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Draw the start and end positions before choosing their order in the calculation.

<details>
<summary>Second hint after another attempt</summary>

Check the sign and unit on 128, 114 and 120. The starter already appends m to your numeric result.

</details>
</details>

## Check and explain

Check the sign and unit on 128, 114 and 120. The starter already appends m to your numeric result. From the course directory run `npm test -- 8.3`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why would using an absolute value hide a useful fact about the trip? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Use a starting temperature of −3 and predict the signed temperature change for two endpoints. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
