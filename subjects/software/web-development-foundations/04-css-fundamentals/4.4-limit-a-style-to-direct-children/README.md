# Limit a style to direct children

A working HTML page. You can match a tag in source to the element in the browser. A descendant selector can match grandchildren as well as children. A direct-child relationship is narrower. Drawing a tiny family tree can explain an unexpected style.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.4 (Advanced selectors), chapter PDF p. 22. 

## Your attempt

Underline only the direct paragraph under the bulletin. Leave the nested quotation and outside note untouched. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.4-limit-a-style-to-direct-children/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Draw three boxes around the matching paragraphs and locate their immediate parents.

<details>
<summary>Second hint after another attempt</summary>

Inspect the three computed text decorations. Only the direct summary should be underlined.

</details>
</details>

## Check and explain

Inspect the three computed text decorations. Only the direct summary should be underlined. From the course directory run `npm test -- 4.4`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What extra notes would a broad descendant selector affect? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Rearrange the nesting in a separate notice and predict which paragraphs still match. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
