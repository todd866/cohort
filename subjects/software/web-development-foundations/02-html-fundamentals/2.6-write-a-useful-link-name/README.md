# Write a useful link name

An HTML file you can open in a browser and the distinction between a tag and its text. A link can be read out of the surrounding sentence. In a list of links, repeated names such as More give few clues about their destinations.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.6 (Links), chapter PDF p. 38. 

## Your attempt

Give the link a descriptive name containing Hours. Point it to the existing opening-hours section so a keyboard user can follow it. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.6-write-a-useful-link-name/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the target heading's id first, then read the link text alone.

<details>
<summary>Second hint after another attempt</summary>

Tab to the link, press Enter and inspect the fragment.

</details>
</details>

## Check and explain

Tab to the link, press Enter and inspect the fragment. From the course directory run `npm test -- 2.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What needs to change if you introduce a second link to directions? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a list of three independent resource links and read only their names. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
