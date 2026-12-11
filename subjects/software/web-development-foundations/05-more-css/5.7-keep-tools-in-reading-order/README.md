# Keep tools in reading order

CSS selectors, boxes and a way to open computed styles in developer tools. Flexbox can change visual placement independently of HTML order. A keyboard user may get a different sequence when visual order and source order diverge.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.7 (LAB: Recipe with flexbox (CSS)), chapter PDF p. 83. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Display the three tool links in one flex row with their text order Load, Inspect, Save. Keep keyboard order aligned with their left-to-right order. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.7-keep-tools-in-reading-order/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Read the HTML in sequence before considering visual order rules.

<details>
<summary>Second hint after another attempt</summary>

Tab through each link. The responding positions should move left to right while their top edges match.

</details>
</details>

## Check and explain

Tab through each link. The responding positions should move left to right while their top edges match. From the course directory run `npm test -- 5.7`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What might confuse a user if the last visual action received focus first? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Lay out four workflow actions in a different project and test forward and reverse navigation. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
