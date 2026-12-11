# Compare two viewports

A browser, a terminal and the ability to open, save and refresh a text file. A viewport is the area available to display a page. A 420-pixel-wide notice can fit on a desktop while its right edge escapes a 320-pixel viewport.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.4 (Web trends), chapter PDF p. 36. 

## Your attempt

Predict which of two windows, 320 or 900 CSS pixels wide, forces horizontal scrolling. Measure both in device mode. Explain why simply increasing the page's length would change a different measurement. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.4-compare-two-viewports/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the document's scroll width with its client width in the console.

<details>
<summary>Second hint after another attempt</summary>

The narrow window overflows horizontally. The wide window fits. Reproduce the difference by changing width alone.

</details>
</details>

## Check and explain

The narrow window overflows horizontally. The wide window fits. Reproduce the difference by changing width alone. From the course directory run `npm test -- 1.4`. This observation check runs on the supplied fixture. Your prediction and explanation go in your own notebook.

Which change in how people access the web makes this comparison relevant? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Try four intermediate widths. Bracket the first width that fits the notice. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
