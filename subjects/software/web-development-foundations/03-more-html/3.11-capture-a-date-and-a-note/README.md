# Capture a date and a note

An HTML document with a heading and links. Bring a keyboard for the form exercises. Different widgets suit different values. A maintenance date has a known format; a field note can span multiple lines. Submission needs names for both controls.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.11 (LAB: Happy birthday message creator (HTML)), chapter PDF p. 85. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Add a labeled Service date control and a labeled Notes textarea. Submit with GET using the keys date and notes. Verify the invented values without sending them beyond localhost. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.11-capture-a-date-and-a-note/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare one concise date with a two-line note. Match each kind of value to a control.

<details>
<summary>Second hint after another attempt</summary>

Enter 2030-06-12 and two lines of text, submit and inspect the decoded query parameters.

</details>
</details>

## Check and explain

Enter 2030-06-12 and two lines of text, submit and inspect the decoded query parameters. From the course directory run `npm test -- 3.11`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which selection would be difficult to enter if the note had been implemented as a single-line text field? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Change the form to record an inspection date and a multi-line fault description. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
