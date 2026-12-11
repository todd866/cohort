# Structure a field page

An HTML file you can open in a browser and the distinction between a tag and its text. A page title labels the browser tab. A main landmark encloses the page's primary content, and its heading gives that content a name. A trail report can have a short tab title and a longer visible heading.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.1 (HTML document structure), chapter PDF p. 1. 

## Your attempt

Wrap the supplied observation as the page's main content. Give it a level-one heading, a paragraph and a meaningful tab title containing Field log. Sketch the reading order first. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.1-structure-a-field-page/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the head in the source with the content that actually appears on the page.

<details>
<summary>Second hint after another attempt</summary>

Use the browser's accessibility inspector to locate the main landmark and its heading.

</details>
</details>

## Check and explain

Use the browser's accessibility inspector to locate the main landmark and its heading. From the course directory run `npm test -- 2.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which label helps someone choosing between browser tabs, and which helps someone navigating inside this page? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a microscope booking notice with a different tab title and heading. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
