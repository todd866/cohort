# Set readable text spacing

A working HTML page. You can match a tag in source to the element in the browser. Line height controls the distance between lines of text. With a 20px font, a unitless line height of 1.5 yields 30 CSS pixels. The value changes if the font size changes.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.6 (Font and text properties), chapter PDF p. 51. 

## Your attempt

Make the report 18px with a line height between 27 and 31 CSS pixels. Predict the resulting ratio before reading it from the inspector. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.6-set-readable-text-spacing/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compute one possible ratio from the supplied size and line-height range.

<details>
<summary>Second hint after another attempt</summary>

Observe computed font size and line height on the report paragraph. Divide the two values in your notebook.

</details>
</details>

## Check and explain

Observe computed font size and line height on the report paragraph. Divide the two values in your notebook. From the course directory run `npm test -- 4.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How would a relative line height respond if the user enlarged the font? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create a denser caption while retaining more generous spacing for body text. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
