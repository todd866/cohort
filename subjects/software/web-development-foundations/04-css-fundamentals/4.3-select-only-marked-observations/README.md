# Select only marked observations

A working HTML page. You can match a tag in source to the element in the browser. A class selector targets elements carrying its class. Selecting every paragraph would also change unrelated housekeeping notes.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.3 (Basic selectors), chapter PDF p. 13. 

## Your attempt

Make only the two field readings bold. Leave the maintenance sentence at its original weight. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.3-select-only-marked-observations/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the class values of the three paragraphs.

<details>
<summary>Second hint after another attempt</summary>

Read the three computed font weights. Both readings should be at least 600 and the maintenance note should be below 600.

</details>
</details>

## Check and explain

Read the three computed font weights. Both readings should be at least 700 and the maintenance note should be below 700. From the course directory run `npm test -- 4.3`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What happens to a new paragraph if you forget to mark it as a reading? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create four station notes, marking only the two provisional observations. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
