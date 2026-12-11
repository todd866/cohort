# Give a notice a heading

A browser, a terminal and the ability to open, save and refresh a text file. HTML elements describe the role of text. A bold phrase can look like a heading while a browser's heading list still skips it. A small page about bus stops could use its route name as its main heading.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.5 (Introduction to HTML), chapter PDF p. 46. 

## Your attempt

Turn the first line into a level-one heading and the service note into a paragraph. Keep their text. Predict which line a heading navigator will find. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.5-give-a-notice-a-heading/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Look up the element currently wrapping the first line in the inspector.

<details>
<summary>Second hint after another attempt</summary>

Inspect the heading list. It should contain East entrance and the paragraph should remain below it.

</details>
</details>

## Check and explain

Inspect the heading list. It should contain East entrance and the paragraph should remain below it. From the course directory run `npm test -- 1.5`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which part of your change gives assistive technology a meaningful structure? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Make a separate page for a gallery opening with one heading and two supporting paragraphs. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
