# Choose an image for the available width

An existing HTML/CSS layout and the ability to change its viewport in developer tools. Responsive images can expose alternative resources. A picture source can select a different file based on a media condition, and the final img provides the fallback and alternative text.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.5 (Responsive images), chapter PDF p. 33. 

## Your attempt

Use the two original map assets. Select field-map-wide.png at viewports of 640px and above and field-map.png below that point. Keep a meaningful alternative description. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.5-choose-an-image-for-the-available-width/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect currentSrc after a fresh load at each width. The declared src alone does not identify the selected candidate.

<details>
<summary>Second hint after another attempt</summary>

At 360 and 820px inspect currentSrc and naturalWidth, and verify that the image fits inside the sheet.

</details>
</details>

## Check and explain

At 360 and 820px inspect currentSrc and naturalWidth, and verify that the image fits inside the sheet. From the course directory run `npm test -- 6.5`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

When might CSS make an image visually smaller while the browser still downloads the larger file? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Choose between two original views of a different diagram at a 500px breakpoint. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
