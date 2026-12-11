# Wire a browser action

A browser, a terminal and the ability to open, save and refresh a text file. A click can change the current document without loading a new resource. A counter app could update the visible count after the button fires an event.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.7 (Introduction to JavaScript), chapter PDF p. 59. 

## Your attempt

Connect the supplied button to the status region. Change Waiting to Ready when activated. Predict whether keyboard activation should work before testing it. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.7-wire-a-browser-action/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Identify the button and the status element separately. The status needs its text updated after activation.

<details>
<summary>Second hint after another attempt</summary>

Tab to the button and press Space. The live status should say Ready and the page URL should stay the same.

</details>
</details>

## Check and explain

Tab to the button and press Space. The live status should say Ready and the page URL should stay the same. From the course directory run `npm test -- 1.7`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why can a native button use the same click handler with either a pointer or a keyboard? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Replace Ready with a message that names one selected route. Try keyboard activation on that version. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
