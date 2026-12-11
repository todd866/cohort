# Style one notice

A browser, a terminal and the ability to open, save and refresh a text file. CSS declarations affect selected elements. A class marks a group that can share presentation independent of its HTML element name. If two notices share a class, a single rule can style both.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.6 (Introduction to CSS), chapter PDF p. 53. 

## Your attempt

Give only the delayed message a solid left border at least four pixels wide. Keep the ordinary message borderless. Predict which box edge changes. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.6-style-one-notice/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect both paragraphs' class attributes before choosing a selector.

<details>
<summary>Second hint after another attempt</summary>

Compare the two left borders in Computed Styles. Their widths should differ.

</details>
</details>

## Check and explain

Compare the two left borders in Computed Styles. Their widths should differ. From the course directory run `npm test -- 1.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

If a third paragraph gets the delayed class, how would its appearance change? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Mark two of four train departures as delayed and add a cue that remains visible without color. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
