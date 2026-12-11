# Reserve a diagram's space

An existing HTML/CSS layout and the ability to change its viewport in developer tools. An image's intrinsic ratio relates its width and height. A 320 by 160 diagram has a 2:1 ratio. Reserving that space helps the content below it stay in place as the resource loads.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 6, §6.8 (LAB: Responsive images for a vacation website), chapter PDF p. 60. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Give the supplied large diagram explicit intrinsic dimensions matching its resource. Make it scale down without distortion or sideways scrolling in a 320px window. Predict the height at a rendered width of 200px. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/06-mobile-web-development/6.8-reserve-a-diagram-s-space/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the dimensions in the image file with its visible bounding rectangle.

<details>
<summary>Second hint after another attempt</summary>

Check at 320 and 900px. Inspect both the HTML dimensions and the rendered ratio.

</details>
</details>

## Check and explain

Check at 320 and 900px. Inspect both the HTML dimensions and the rendered ratio. From the course directory run `npm test -- 6.8`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why can an image with the correct intrinsic ratio still overflow a narrow page? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Scale a 3:2 image for another project and predict its height at two available widths. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
