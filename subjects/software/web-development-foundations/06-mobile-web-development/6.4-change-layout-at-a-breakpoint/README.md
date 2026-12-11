# Change layout at a breakpoint

An existing HTML/CSS layout and the ability to change its viewport in developer tools. A media query applies CSS when a condition matches. A gallery can start in one column, then gain a second column when space permits. Testing only extreme widths may miss an off-by-one breakpoint.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.4 (Media queries), chapter PDF p. 23. 

## Your attempt

Implement a 640px breakpoint. The two route cards should stack at 639px and sit side by side at 640px. Preserve reading and keyboard order. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.4-change-layout-at-a-breakpoint/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect top and left edges at widths one pixel apart.

<details>
<summary>Second hint after another attempt</summary>

Check 320, 639, 640 and 900 CSS pixels. The page should fit at all four sizes.

</details>
</details>

## Check and explain

Check 320, 639, 640 and 900 CSS pixels. The page should fit at all four sizes. From the course directory run `npm test -- 6.4`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why does testing the two sides of the breakpoint tell you more than checking only 320 and 900? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a three-card layout with a different breakpoint and verify both adjacent widths. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
