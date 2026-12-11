# Measure the box model

A working HTML page. You can match a tag in source to the element in the browser. The rendered border box includes content, padding and border. A 70px content box with 5px padding on each side occupies 80px before borders; its margin lies outside the measured box.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 4, §4.7 (Box model), chapter PDF p. 60. 

## Your attempt

Give the label 120px of content, 10px of padding on all sides and a 2px solid border. Predict its border-box width before measuring it. Use content-box sizing. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/04-css-fundamentals/4.7-measure-the-box-model/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Make a cross-section with separate content, padding and border layers.

<details>
<summary>Second hint after another attempt</summary>

Compare the bounding box, computed padding and border with your drawing.

</details>
</details>

## Check and explain

Compare the bounding box, computed padding and border with your drawing. From the course directory run `npm test -- 4.7`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What would happen to content width if you kept the same declared width and switched to border-box sizing? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a tag with 90px content and unequal left/right padding, and calculate its measured width. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
