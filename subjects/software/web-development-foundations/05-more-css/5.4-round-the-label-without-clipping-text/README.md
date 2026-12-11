# Round the label without clipping text

CSS selectors, boxes and a way to open computed styles in developer tools. A rounded border changes a box's corners while leaving its content in the document flow. A shadow can emphasize elevation without adding to the measured width.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.4 (Special effects), chapter PDF p. 42. 

## Your attempt

Give the warning tag rounded corners of at least 8px and a visible shadow. Keep the whole label visible when text size doubles. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.4-round-the-label-without-clipping-text/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Measure the tag before and after changing the shadow. Then enlarge its text in the inspector.

<details>
<summary>Second hint after another attempt</summary>

Check the computed corner radius and shadow, and compare its scroll and client dimensions after enlarging the text.

</details>
</details>

## Check and explain

Check the computed corner radius and shadow, and compare its scroll and client dimensions after enlarging the text. From the course directory run `npm test -- 5.4`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which change affects the apparent edge without expanding the allocated layout box? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Give a new exhibit label a softer shadow and test with a two-word and a long label. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
