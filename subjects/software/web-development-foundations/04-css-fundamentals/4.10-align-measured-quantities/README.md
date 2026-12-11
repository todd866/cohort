# Align measured quantities

A working HTML page. You can match a tag in source to the element in the browser. Tables can align numeric cells separately from text labels. Right-aligned numbers share a common end position, which can make values of different lengths easier to compare.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.10 (LAB: Auto loan (CSS)), chapter PDF p. 88. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Right-align the numeric measurement cells. Keep the station labels left-aligned and leave the table structure intact. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.10-align-measured-quantities/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Choose the cells by role or column rather than by the literal numbers they contain.

<details>
<summary>Second hint after another attempt</summary>

Compare the right edge of 7 with the right edge of 104 in the two rows.

</details>
</details>

## Check and explain

Compare the right edge of 7 with the right edge of 104 in the two rows. From the course directory run `npm test -- 4.10`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How would your selector behave if the two measurement values were swapped? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Add a unit column and keep only the numeric column aligned at its right edge. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
