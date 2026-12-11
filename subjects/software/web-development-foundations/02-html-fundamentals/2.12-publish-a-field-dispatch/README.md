# Publish a field dispatch

An HTML file you can open in a browser and the distinction between a tag and its text. An article can stand on its own. A machine-readable date associates a visible date label with a value that can be processed.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.12 (LAB: News article (HTML)), chapter PDF p. 91. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Build an article about the provided gauge reading. Include a heading, a time element with both a machine-readable date and visible full date for 2030-04-03 (English month name or ISO format), and one paragraph explaining what the reading describes. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.12-publish-a-field-dispatch/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Choose which content still makes sense when copied out of this page.

<details>
<summary>Second hint after another attempt</summary>

Inspect the article boundary and compare the time element's datetime value with the displayed date.

</details>
</details>

## Check and explain

Inspect the article boundary and compare the time element's datetime value with the displayed date. From the course directory run `npm test -- 2.12`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What would a feed reader lose if the date were only an image? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Draft a separate maintenance bulletin with a different date and measurement. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
