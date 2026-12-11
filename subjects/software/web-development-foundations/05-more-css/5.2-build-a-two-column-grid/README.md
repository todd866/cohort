# Build a two-column grid

CSS selectors, boxes and a way to open computed styles in developer tools. Grid places items along row and column tracks. Four records in two equal columns form two rows; three records leave the final cell vacant.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.2 (Grid layout), chapter PDF p. 16. 

## Your attempt

Arrange the four observation cards in two equal columns, with at least an 8px gap in both directions. Predict positions for the third card. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.2-build-a-two-column-grid/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Draw a two-by-two grid and number the cells in source order.

<details>
<summary>Second hint after another attempt</summary>

Compare left and top edges for all four cards and measure the two track widths.

</details>
</details>

## Check and explain

Compare left and top edges for all four cards and measure the two track widths. From the course directory run `npm test -- 5.2`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How would the arrangement change if a fifth record were appended? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Lay out five equipment notices and mark the cell where a sixth would appear. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
