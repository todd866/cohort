# Place nine sample plots

CSS selectors, boxes and a way to open computed styles in developer tools. A two-dimensional grid can represent a sampling plan. With three equal columns, plot 5 should lie beneath plot 2 and to the right of plot 4.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.8 (LAB: Tic-tac-toe with grid layout (CSS)), chapter PDF p. 86. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Arrange the nine plot identifiers in a square three-by-three grid. Use grid tracks for three equal columns and use a small positive gap. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.8-place-nine-sample-plots/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Sketch rows and columns, then predict which cells share a left edge with plot 2.

<details>
<summary>Second hint after another attempt</summary>

Measure the x coordinates of plots 2, 5 and 8 and the y coordinates of plots 4 through 6.

</details>
</details>

## Check and explain

Measure the x coordinates of plots 2, 5 and 8 and the y coordinates of plots 4 through 6. From the course directory run `npm test -- 5.8`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which part of the layout would need to change for a two-column inspection sheet? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a fresh four-column sample plate with one cell intentionally vacant. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
