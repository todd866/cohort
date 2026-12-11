# Keep a styled form usable

CSS selectors, boxes and a way to open computed styles in developer tools. A label placed beside or above a control still needs a programmatic association. Padding on a native control can increase its hit area without replacing its keyboard behavior.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.5 (Styling forms), chapter PDF p. 58. 

## Your attempt

Increase both input and button heights to at least 38px. Keep each within its form at 320px and preserve the native label and keyboard order. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.5-keep-a-styled-form-usable/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the box model before adding a fixed width.

<details>
<summary>Second hint after another attempt</summary>

Tab through both controls at 320px, check their bounding boxes, and verify that clicking the label focuses the input.

</details>
</details>

## Check and explain

Tab through both controls at 320px, check their bounding boxes, and verify that clicking the label focuses the input. From the course directory run `npm test -- 5.5`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How could added padding make a form overflow if its declared width already fills the container? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Restyle a different form using a longer label and compare both keyboard paths. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
