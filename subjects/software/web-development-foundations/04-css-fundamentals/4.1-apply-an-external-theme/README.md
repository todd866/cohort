# Apply an external theme

A working HTML page. You can match a tag in source to the element in the browser. An external stylesheet can apply a visual change to multiple documents. For example, one header rule can change the padding of matching headings on many pages.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.1 (Using CSS in HTML), chapter PDF p. 1. 

## Your attempt

Connect the supplied theme file using a stylesheet link. Predict which part of the page will gain a bottom border. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.1-apply-an-external-theme/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Open theme.css and identify the selector it uses.

<details>
<summary>Second hint after another attempt</summary>

Inspect the heading's computed bottom border. It should become solid and three pixels wide.

</details>
</details>

## Check and explain

Inspect the heading's computed bottom border. It should become solid and three pixels wide. From the course directory run `npm test -- 4.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

If two pages link to the same file, which edits need to be made only once? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create another page sharing the theme and verify how one saved change reaches both. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
