# Repair a mislabeled page

An HTML file you can open in a browser and the distinction between a tag and its text. A browser can render a file even when its tab title and visible heading disagree. The tab title describes the whole document when someone bookmarks it.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.11 (LAB: Training lab (HTML)), chapter PDF p. 87. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Compare the heading with the tab title. Make both identify Lantern workshop. Leave the short schedule in its own paragraph. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.11-repair-a-mislabeled-page/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the head and the body separately.

<details>
<summary>Second hint after another attempt</summary>

The bookmark name and main heading should both identify Lantern workshop.

</details>
</details>

## Check and explain

The bookmark name and main heading should both identify Lantern workshop. From the course directory run `npm test -- 2.11`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which elements would be useful when two related workshops open in different tabs? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Give a lost-property desk a short bookmark title and a longer accessible heading. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
