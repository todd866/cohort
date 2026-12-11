# Compare a saved edit with a live edit

An HTML file you can open in a browser and the distinction between a tag and its text. The inspector can temporarily change the loaded document. A refresh reads the saved source again. A replacement heading entered only in the inspector will disappear on reload.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.2 (HTML sandbox), chapter PDF p. 11. The print shows the online editor. This local starter provides an executable exercise.

## Your attempt

Change Draft in the inspector first. Predict what a reload does. Now edit the file so the heading reads Open studio and repeat the reload. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.2-compare-a-saved-edit-with-a-live-edit/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Open the original file in your editor after trying Elements.

<details>
<summary>Second hint after another attempt</summary>

The heading should still read Open studio after a hard refresh.

</details>
</details>

## Check and explain

The heading should still read Open studio after a hard refresh. From the course directory run `npm test -- 2.2`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What evidence distinguishes an unsaved inspector experiment from a saved source change? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Change the browser title from the console, then make the same change persistent through a file edit. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
