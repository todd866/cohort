# Make a navigable site guide

An HTML file you can open in a browser and the distinction between a tag and its text. Fragment links connect a navigation region to locations on the same page. Each destination needs a unique id.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.13 (LAB: Hometown webpage (HTML)), chapter PDF p. 94. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Add a navigation landmark with links to both existing locations, Station and Garden. Decide which link comes first for visitors arriving by rail. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.13-make-a-navigable-site-guide/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare each link destination with one of the two existing ids.

<details>
<summary>Second hint after another attempt</summary>

Start with the keyboard and reach both locations using labeled links. Each should target a different heading.

</details>
</details>

## Check and explain

Start with the keyboard and reach both locations using labeled links. Each should target a different heading. From the course directory run `npm test -- 2.13`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How could you test whether renaming the Garden heading accidentally broke navigation? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a guide to a two-room exhibition with distinct link text and matching targets. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
