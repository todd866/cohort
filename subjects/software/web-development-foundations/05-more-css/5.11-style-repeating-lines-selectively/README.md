# Style repeating lines selectively

CSS selectors, boxes and a way to open computed styles in developer tools. Adjacent-sibling selectors can give a line a different treatment based on what immediately precedes it. A label may introduce a set of instructions without changing every instruction in the set.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 5, §5.11 (LAB: Stylish song (CSS)), chapter PDF p. 94. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Indent only the first instruction following each heading. Preserve the second instruction in each group at its original margin. Predict the outcome on paper before editing or inspecting a result.

Open [starter.css](web/starter.css) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/05-more-css/5.11-style-repeating-lines-selectively/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Trace the immediately preceding element for each paragraph.

<details>
<summary>Second hint after another attempt</summary>

Compare the left margins across the four instructions. The first in each pair should be at least 12px and the other two zero.

</details>
</details>

## Check and explain

Compare the left margins across the four instructions. The first in each pair should be at least 12px and the other two zero. From the course directory run `npm test -- 5.11`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How would inserting a paragraph between the heading and first instruction affect the result? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Apply a distinct lead style to the first note after each exhibit title. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
