# Give an exhibit a shared accent

A working HTML page. You can match a tag in source to the element in the browser. A custom property names a reusable CSS value. If a border and heading use the same variable, changing it in one place should change both visual elements.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.8 (Example: Styled band webpage), chapter PDF p. 75. 

## Your attempt

Use the supplied --ink token for the card heading's text and its bottom border. Make that border solid and two pixels wide. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.8-give-an-exhibit-a-shared-accent/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Find the token on the exhibit container, then decide which descendants can inherit its value.

<details>
<summary>Second hint after another attempt</summary>

Change the token in developer tools from its initial value to a contrasting color and verify that both heading and border follow.

</details>
</details>

## Check and explain

Change the token in developer tools from its initial value to a contrasting color and verify that both heading and border follow. From the course directory run `npm test -- 4.8`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why would duplicating a literal color in the two declarations make this change harder? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Use a different token to coordinate a timetable heading and its separator. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
