# Make one list item stand out

A working HTML page. You can match a tag in source to the element in the browser. A class can identify a state independently of list position. If the priority item moves from first to last, its styling should travel with it.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.11 (LAB: Sleep recommendation list (CSS)), chapter PDF p. 92. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Give only the high-priority list item a bold weight of 700 or greater. Move it to the end in the inspector and check its styling again. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.11-make-one-list-item-stand-out/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Find the marker of priority that persists after reordering.

<details>
<summary>Second hint after another attempt</summary>

Compare all three font weights before and after the list order changes.

</details>
</details>

## Check and explain

Compare all three font weights before and after the list order changes. From the course directory run `npm test -- 4.11`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How could a positional selector mislabel the next item when the list is reordered? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Choose a new pending task in a shopping list and distinguish it without changing the order. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
