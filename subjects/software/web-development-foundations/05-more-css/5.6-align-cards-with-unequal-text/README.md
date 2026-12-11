# Align cards with unequal text

CSS selectors, boxes and a way to open computed styles in developer tools. Two notes can have unequal paragraph lengths even when their cards share a row. A card can use its own layout to keep its action aligned with a neighboring action.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.6 (Example: Styled Restaurant Reviews), chapter PDF p. 72. 

## Your attempt

Put the two cards side by side at the supplied desktop width. Align the lower edges of their links despite their different text lengths. Keep the source order and tab order. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.6-align-cards-with-unequal-text/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Identify the outer container and the layout inside each card as separate decisions.

<details>
<summary>Second hint after another attempt</summary>

Inspect the two link rectangles, then Tab through them to confirm the source order.

</details>
</details>

## Check and explain

Inspect the two link rectangles, then Tab through them to confirm the source order. From the course directory run `npm test -- 5.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why does aligning the cards alone sometimes leave their actions at different heights? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Add a third card several lines longer than the others and repeat the edge comparison. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
