# Anchor a map marker

CSS selectors, boxes and a way to open computed styles in developer tools. An absolutely positioned element can use a positioned ancestor as its containing block. Without that ancestor, a marker may drift to a page corner unrelated to the map.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.3 (Positioning elements), chapter PDF p. 32. 

## Your attempt

Anchor the marker inside the schematic board, 12 CSS pixels from its right edge and 10 from its top. Preserve the normal document flow around the board. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.3-anchor-a-map-marker/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Identify the element whose rectangle should define the measurement.

<details>
<summary>Second hint after another attempt</summary>

Compare the marker's rectangle with the board's rectangle. Resize the viewport and compare again.

</details>
</details>

## Check and explain

Compare the marker's rectangle with the board's rectangle. Resize the viewport and compare again. From the course directory run `npm test -- 5.3`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What change would the visitor see if the marker were anchored to the viewport? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Anchor an instruction marker at the opposite corner of an unrelated seating plan. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
