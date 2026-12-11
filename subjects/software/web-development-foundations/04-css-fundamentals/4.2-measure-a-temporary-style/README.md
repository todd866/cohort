# Measure a temporary style

A working HTML page. You can match a tag in source to the element in the browser. A live CSS edit in developer tools changes the current rendering. A text file edit survives a reload. If an experiment sets a border to 6px only in the inspector, returning to the page loses it.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.2 (CSS sandbox), chapter PDF p. 11. The print shows the online editor. This local starter provides an executable exercise.

## Your attempt

Try a six-pixel solid top border on the sample in developer tools. Reload, then persist the same change in starter.css. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.2-measure-a-temporary-style/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the temporary rule in Styles with the selector in the saved file.

<details>
<summary>Second hint after another attempt</summary>

Refresh and measure the border in Computed. It should still be six pixels wide.

</details>
</details>

## Check and explain

Refresh and measure the border in Computed. It should still be six pixels wide. From the course directory run `npm test -- 4.2`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why is a screenshot insufficient evidence that a source change was saved? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Test a different color on a second note and verify its persistence after a reload. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
