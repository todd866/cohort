# Trace an unapplied CSS rule

HTML class selectors and a local preview where edits can be reloaded. A valid declaration can have no effect when its selector matches nothing. In a different example, `.ticket` would miss an element whose only class is `ticketed`. The browser can load the stylesheet successfully in both cases. Inspect the DOM and the rule that actually matched. [Chrome DevTools, View and change CSS](https://developer.chrome.com/docs/devtools/css/) (accessed 2026-12-09).

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 7, §7.1 (Debugging and Testing Tools), chapter PDF p. 1. The print has a short introduction and reading links. Its external videos are unavailable in the export.

## Your attempt

Reproduce the silent defect in this instrument panel. The label includes the word Alarm, but the expected four-pixel solid left border is missing. Save a before observation and the smallest set of steps that reproduces it. Find one cause and fix it without restyling ordinary readings. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/07-debugging-processes-and-testing-tools/7.1-trace-an-unapplied-css-rule/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

In Network, confirm starter.css returned 200. Inspect the Alarm element's class and try the stylesheet selector in the console. A zero-length match is evidence.

<details>
<summary>Second hint after another attempt</summary>

Inspect the spelling in the class attribute and in the CSS selector character by character. Keep the semantic state label intact.

</details>
</details>

## Check and explain

Record the original selector's match count and the computed border before editing. After saving and reloading, verify a four-pixel solid border on Alarm only. Add a second alarm record temporarily so a fix targeting just the first element is exposed. From the course directory run `npm test -- 7.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which observation ruled out a missing stylesheet, and which observation isolated the mismatched selector? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Open the [separate return fixture](web/return.html), debug why the floor-plan link jumps to the wrong destination, and record a minimal keyboard reproduction and one prevention check. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
