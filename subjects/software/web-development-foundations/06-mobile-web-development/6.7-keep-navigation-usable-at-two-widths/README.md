# Keep navigation usable at two widths

An existing HTML/CSS layout and the ability to change its viewport in developer tools. Wrapping navigation can preserve link names on small screens. In a wide horizontal arrangement, keyboard order should still match the order used on the narrow screen.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.7 (LAB: Media queries for a vacation website), chapter PDF p. 55. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Make the three navigation links occupy three distinct rows at 320px and one row at 800px. Keep their left-to-right or top-to-bottom order Start, Route, Contact. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.7-keep-navigation-usable-at-two-widths/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Plot the links' coordinates in each viewport before and after the layout change.

<details>
<summary>Second hint after another attempt</summary>

Use only Tab to visit Start, Route and Contact at both widths. Check that none of their labels is clipped.

</details>
</details>

## Check and explain

Use only Tab to visit Start, Route and Contact at both widths. Check that none of their labels is clipped. From the course directory run `npm test -- 6.7`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What accessibility problem would hiding the last link at 320px create? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a new navigation set with an unusually long third label and recheck it at 320px. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
