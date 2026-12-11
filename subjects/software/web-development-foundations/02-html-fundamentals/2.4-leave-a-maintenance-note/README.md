# Leave a maintenance note

An HTML file you can open in a browser and the distinction between a tag and its text. An HTML comment survives in source while remaining outside the rendered text. A maintainer can explain a choice without adding spoken or visible instructions to the page.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.4 (Comments), chapter PDF p. 27. 

## Your attempt

Make the visible maintainer note a comment. Preserve the word archive in the comment and keep the visitor's heading on screen. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.4-leave-a-maintenance-note/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

View Source and the rendered page side by side.

<details>
<summary>Second hint after another attempt</summary>

Search the rendered text for archive, then search the source. Only the source should contain it.

</details>
</details>

## Check and explain

Search the rendered text for archive, then search the source. Only the source should contain it. From the course directory run `npm test -- 2.4`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why should a comment never be used to hide a secret from someone who can open the page? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Add a different comment explaining why a temporary route name was retained. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
