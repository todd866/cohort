# Wrap a row of tags

CSS selectors, boxes and a way to open computed styles in developer tools. Flexbox arranges items along a main axis. When wrapping is allowed, an item without enough room moves to the next line. Three 90px labels need more than 270px if you add gaps.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.1 (Flexbox), chapter PDF p. 1. 

## Your attempt

Put the three tags in a wrapping flex row with an 8px gap. Predict how many rows will fit in the supplied 204px container. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.1-wrap-a-row-of-tags/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the parent before styling the individual tags.

<details>
<summary>Second hint after another attempt</summary>

Measure the first two tags' top edges and compare them with the third. Increase the container width and check again.

</details>
</details>

## Check and explain

Measure the first two tags' top edges and compare them with the third. Increase the container width and check again. From the course directory run `npm test -- 5.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How can an item move to a second line even though the browser kept the original document order? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Try four 70px tags in a different width and predict their rows before reloading. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
