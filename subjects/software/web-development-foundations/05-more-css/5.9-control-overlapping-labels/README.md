# Control overlapping labels

CSS selectors, boxes and a way to open computed styles in developer tools. Stacking order matters where elements overlap. A higher paint layer can intercept a pointer even though the covered object still exists in the document.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.9 (LAB: Playing cards (CSS)), chapter PDF p. 89. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

The two labels overlap already. Bring the Gate marker in front without moving either label. Predict which element a click at their overlap will hit. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.9-control-overlapping-labels/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the positioned labels and compare their stacking levels.

<details>
<summary>Second hint after another attempt</summary>

Use the overlap midpoint in the inspector and verify that Gate is the topmost element.

</details>
</details>

## Check and explain

Use the overlap midpoint in the inspector and verify that Gate is the topmost element. From the course directory run `npm test -- 5.9`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why might moving an element with margins hide the original problem instead of fixing the intended order? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create a three-layer map annotation and justify the precedence of each layer. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
