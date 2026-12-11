# Preserve meaningful line breaks

An HTML file you can open in a browser and the distinction between a tag and its text. Whitespace in source usually collapses in rendered text. Line breaks can carry meaning inside one postal address without creating multiple paragraph blocks.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.15 (LAB: Poem (HTML)), chapter PDF p. 100. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Mark up the supplied return address as one address block with three visible lines in the existing order. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.15-preserve-meaningful-line-breaks/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

A newline in the editor and a line break in the document tree are different things.

<details>
<summary>Second hint after another attempt</summary>

Inspect one address block and two internal line breaks. Read all three lines aloud in order.

</details>
</details>

## Check and explain

Inspect one address block and two internal line breaks. Read all three lines aloud in order. From the course directory run `npm test -- 2.15`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why would three independent headings be a misleading structure for an address? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Format a two-line sample shipping label while keeping the whole sender address meaningful. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
