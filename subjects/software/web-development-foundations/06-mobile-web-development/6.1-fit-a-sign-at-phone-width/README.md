# Fit a sign at phone width

An existing HTML/CSS layout and the ability to change its viewport in developer tools. A small viewport leaves less inline space. A notice fixed at 430 CSS pixels can extend beyond the right edge of a 320px screen even when its text could wrap. Inspecting just a wide window can hide this defect.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.1 (Mobile websites and browsers), chapter PDF p. 1. 

## Your attempt

Make the warning fit a 320px viewport and stay at most 430px wide on desktop. Keep all of its text visible. Sketch which property should be an upper bound. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.1-fit-a-sign-at-phone-width/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Measure the document and the warning separately at the narrow width.

<details>
<summary>Second hint after another attempt</summary>

Use 320px and 960px. The page should have no horizontal scroll and the full warning should remain readable.

</details>
</details>

## Check and explain

Use 320px and 960px. The page should have no horizontal scroll and the full warning should remain readable. From the course directory run `npm test -- 6.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What would a user lose if you merely hid the horizontal scrollbar? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Design a timetable notice with a much longer station name and test the same two sizes. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
