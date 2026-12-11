# Validate a booking email

An HTML document with a heading and links. Bring a keyboard for the form exercises. An email control provides browser-side format feedback. A required email rejects both empty text and a malformed address. Use invented addresses in local practice.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.10 (LAB: Form for joining a social network (HTML)), chapter PDF p. 82. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Create a required, visibly labeled Email field for the local booking form and a Book button. Predict what happens to blank input, trail and guest@example.test. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.10-validate-a-booking-email/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Observe the validity state on the textbox after each entered value.

<details>
<summary>Second hint after another attempt</summary>

Native validation should reject the first two and accept the invented address. Use Tab to reach the button.

</details>
</details>

## Check and explain

Native validation should reject the first two and accept the invented address. Use Tab to reach the button. From the course directory run `npm test -- 3.10`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why can't a format check prove the address can receive mail? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a fresh equipment reminder form and test two new invalid address shapes. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
