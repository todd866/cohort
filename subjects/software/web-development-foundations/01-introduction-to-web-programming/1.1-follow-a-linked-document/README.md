# Follow a linked document

A browser, a terminal and the ability to open, save and refresh a text file. A hyperlink connects documents by address. A printed bibliography points to a work; following a link also asks the browser to navigate. In this local pair, a dispatch links to one log entry.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.1 (Web history), chapter PDF p. 1. 

## Your attempt

Sketch a two-node map labeled Dispatch and Log. Predict which address visibly changes when you open the entry, then follow it and use Back. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.1-follow-a-linked-document/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Focus the only link with Tab and read its destination before pressing Enter.

<details>
<summary>Second hint after another attempt</summary>

The entry title should appear after Enter. Back should return you to Dispatch.

</details>
</details>

## Check and explain

The entry title should appear after Enter. Back should return you to Dispatch. From the course directory run `npm test -- 1.1`. This observation check runs on the supplied fixture. Your prediction and explanation go in your own notebook.

Which part of this interaction would still work if both files were stored on your own machine? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create a second entry under another filename and draw the resulting three-node map. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
