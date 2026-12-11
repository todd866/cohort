# Keep keyboard focus visible

A working HTML page. You can match a tag in source to the element in the browser. A keyboard user needs a visible indication of the current control. A border that never changes does not by itself communicate which field owns focus.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.13 (LAB: Rate a product form (CSS)), chapter PDF p. 97. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Supply a three-pixel-or-thicker solid focus outline for the rating controls in the fixture color rgb(19, 86, 118). Keep labels readable and move through the controls with Tab. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.13-keep-keyboard-focus-visible/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare a focused control with an unfocused one in the same form.

<details>
<summary>Second hint after another attempt</summary>

Tab to the first radio, then move to the submit button. Inspect the computed outline each time.

</details>
</details>

## Check and explain

Tab to the first radio, then move to the submit button. Inspect the computed outline each time. From the course directory run `npm test -- 4.13`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How can you tell a persistent decorative border apart from a focus indicator? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a focus treatment for a different form, test with the keyboard and then at a narrow width. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
