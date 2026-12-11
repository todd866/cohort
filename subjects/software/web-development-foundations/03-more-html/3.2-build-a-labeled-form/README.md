# Build a labeled form

An HTML document with a heading and links. Bring a keyboard for the form exercises. The visible name of a text control should also be its accessible name. A form may submit a successful named control as a query parameter. A badge request could submit initials under a key named initials.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.2 (Forms), chapter PDF p. 11. 

## Your attempt

Create a local GET form for a visitor's station name. Give the text field a visible label Station, the name station, and a required constraint. Add a native submit button titled Save. First sketch the expected Tab order. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.2-build-a-labeled-form/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

The label must point to the actual field. Check its accessible name before styling the form.

<details>
<summary>Second hint after another attempt</summary>

Press Tab from the top, type North, Tab to Save and press Enter. The browser URL should carry station=North. Submitting an empty field should keep you on the form.

</details>
</details>

## Check and explain

Press Tab from the top, type North, Tab to Save and press Enter. The browser URL should carry station=North. Submitting an empty field should keep you on the form. From the course directory run `npm test -- 3.2`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why does the accessible name and the submitted parameter name serve a different audience? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a fresh lost-property form with a required item field and a differently named query parameter. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
