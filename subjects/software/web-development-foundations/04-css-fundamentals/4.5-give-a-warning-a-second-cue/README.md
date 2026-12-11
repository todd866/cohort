# Give a warning a second cue

A working HTML page. You can match a tag in source to the element in the browser. CSS can communicate a state through shape as well as color. A label reading Caution remains available when a background color cannot be distinguished.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.5 (Common properties), chapter PDF p. 35. 

## Your attempt

Give the caution note a visible solid left border at least 4px wide and some left padding. Preserve the explicit wording and leave the ordinary note unmarked. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.5-give-a-warning-a-second-cue/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Identify the caution class. Then examine both border and the distance between border and text.

<details>
<summary>Second hint after another attempt</summary>

Measure the border and padding on the caution note and compare with the ordinary note.

</details>
</details>

## Check and explain

Measure the border and padding on the caution note and compare with the ordinary note. From the course directory run `npm test -- 4.5`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which cue survives if someone cannot distinguish the chosen colors? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a Wet floor state with a different shape cue and visible wording. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
