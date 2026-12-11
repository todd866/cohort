# Repeat an emulated viewport test

An existing HTML/CSS layout and the ability to change its viewport in developer tools. Device mode can approximate a phone's viewport. Repeating a precise viewport size makes a layout report reproducible. It does not establish how a particular physical device behaves.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.2 (Mobile development tools), chapter PDF p. 9. 

## Your attempt

Use Responsive mode at 375 by 667 and then 900 by 700. Predict which navigation links share a row. Record viewport width and observed line count at each size. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.2-repeat-an-emulated-viewport-test/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the three link rectangles and group them by their top coordinate.

<details>
<summary>Second hint after another attempt</summary>

At 375px the fixed-width link labels wrap into two rows. At 900px they occupy one row.

</details>
</details>

## Check and explain

At 375px the fixed-width link labels wrap into two rows. At 900px they occupy one row. From the course directory run `npm test -- 6.2`. This observation check runs on the supplied fixture. Your prediction and explanation go in your own notebook.

Which observations would require a physical device beyond this emulated test? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Test landscape 667 by 375 and record which measurement changed and which stayed stable. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
