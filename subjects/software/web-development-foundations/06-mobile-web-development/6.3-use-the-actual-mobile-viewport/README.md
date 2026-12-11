# Use the actual mobile viewport

An existing HTML/CSS layout and the ability to change its viewport in developer tools. The viewport meta element tells a mobile browser which layout width to use. Without a matching viewport directive, an emulated phone may lay out a page as a much wider document and shrink the result.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.3 (Viewport), chapter PDF p. 16. 

## Your attempt

Inspect the starter in mobile emulation at 375px. Add viewport metadata that uses the device width and initial scale 1. Keep zoom available. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.3-use-the-actual-mobile-viewport/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare window.innerWidth with the width you picked for the emulated device.

<details>
<summary>Second hint after another attempt</summary>

Reopen at width 375 in mobile mode. The layout viewport should measure 375 CSS pixels, and the markup should allow user zoom.

</details>
</details>

## Check and explain

Reopen at width 375 in mobile mode. The layout viewport should measure 375 CSS pixels, and the markup should allow user zoom. From the course directory run `npm test -- 6.3`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why might resizing an ordinary desktop window fail to reproduce a missing viewport meta element? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create another page at 390px and document the before-and-after layout widths. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
