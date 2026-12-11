# Stripe data rows

A working HTML page. You can match a tag in source to the element in the browser. Alternating backgrounds can help the eye track across a wide table. A header is distinct from the data rows and should keep its own background when records are inserted.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.12 (LAB: Best-selling video games table (CSS)), chapter PDF p. 94. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Give alternating body rows two distinct backgrounds. Keep the first and third body rows the same, and give the header a third background. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.12-stripe-data-rows/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Count siblings within tbody rather than counting the whole table's visual lines.

<details>
<summary>Second hint after another attempt</summary>

Inspect computed row backgrounds. Insert another body row at the top in developer tools and watch the pattern follow the positions.

</details>
</details>

## Check and explain

Inspect computed row backgrounds. Insert another body row at the top in developer tools and watch the pattern follow the positions. From the course directory run `npm test -- 4.12`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why is specifying every other row preferable to hand-assigning a color to each record? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Apply alternating row styling to an unrelated inventory with a two-row table header. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
