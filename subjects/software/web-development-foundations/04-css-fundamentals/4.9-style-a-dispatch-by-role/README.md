# Style a dispatch by role

A working HTML page. You can match a tag in source to the element in the browser. A concise dispatch uses heading, byline and body text for different purposes. Typographic contrast can make the author credit easier to locate without changing the underlying article structure.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.9 (LAB: News article (CSS)), chapter PDF p. 84. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Make only the byline italic. Keep the story and the heading upright. Predict the selector's scope before reloading. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.9-style-a-dispatch-by-role/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the class on the byline rather than targeting its position in the source.

<details>
<summary>Second hint after another attempt</summary>

Check the computed style of each text role. Read the article again with CSS temporarily disabled.

</details>
</details>

## Check and explain

Check the computed style of each text role. Read the article again with CSS temporarily disabled. From the course directory run `npm test -- 4.9`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How can you preserve the roles of these elements when presentation changes? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Style a photo credit in a different article without affecting the caption. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
