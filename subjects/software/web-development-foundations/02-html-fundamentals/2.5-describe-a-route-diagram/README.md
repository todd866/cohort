# Describe a route diagram

An HTML file you can open in a browser and the distinction between a tag and its text. Alternative text communicates the useful information an image contributes in its context. A caption can name a map while alternative text describes the route a reader must take.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.5 (Images), chapter PDF p. 29. 

## Your attempt

Inspect the supplied plan. Give it concise alternative text that communicates the river crossing and direction of travel between the two ends. Avoid simply repeating the caption. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.5-describe-a-route-diagram/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Ask what a visitor would need to know if the map did not load.

<details>
<summary>Second hint after another attempt</summary>

A named image should appear in the accessibility tree. Compare its name with the caption, then check that your description agrees with the diagram.

</details>
</details>

## Check and explain

A named image should appear in the accessibility tree. The browser check verifies the loaded file and its accessible name. Check meaning separately: read the alternative text with the picture hidden, mark the route it describes on paper, then compare the direction and river crossing with the diagram. From the course directory run `npm test -- 2.5`. An untouched starter should fail the accessible-name check.

Which visual details did you leave out, and what information did you preserve? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Replace the map with a seating chart and write alternative text for someone locating the exit. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
