# Adapt a project entry

An existing HTML/CSS layout and the ability to change its viewport in developer tools. A desktop card may put a figure beside a description. A narrow layout can place that figure first and wrap long link labels while preserving a logical source order.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.6 (Example: Responsive band webpage), chapter PDF p. 45. 

## Your attempt

Use one card column at 320px and put the diagram to the left of its description at 850px. Keep the project link keyboard accessible at both sizes. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.6-adapt-a-project-entry/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Write down the intended order of figure, heading, summary and link before choosing the layout.

<details>
<summary>Second hint after another attempt</summary>

Measure the figure and description positions and Tab to the project link at both widths.

</details>
</details>

## Check and explain

Measure the figure and description positions and Tab to the project link at both widths. From the course directory run `npm test -- 6.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which design decision lets the layout change without moving the keyboard destination? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Make a fresh portfolio card for a project with a longer title and check it at the same widths. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
