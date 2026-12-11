# Classify non-overlapping moisture bands

A browser and its JavaScript console. Keep a paper trace beside the editor. Ordered branches can assign each input one category. When two bands touch, the exact boundary must belong to one of them. A label for moderate rain should never also trigger the dry branch.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.5 (More conditionals), chapter PDF p. 35. 

## Your attempt

Write band(value) for an integer sensor reading. Below 3 displays Dry, 3 through 7 displays Damp, and above 7 displays Wet. Sketch the intervals before coding. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.5-classify-non-overlapping-moisture-bands/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Write down the two pairs of adjacent inputs that straddle a boundary.

<details>
<summary>Second hint after another attempt</summary>

Test 2, 3, 7 and 8 and explain how the comparisons avoid a gap or overlap.

</details>
</details>

## Check and explain

Test 2, 3, 7 and 8 and explain how the comparisons avoid a gap or overlap. From the course directory run `npm test -- 8.5`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which single comparison could silently misclassify just one boundary value? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create a three-band daylight classifier with two different thresholds and include a boundary test at each. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
