# Order a shift roster

An HTML document with a heading and links. Bring a keyboard for the form exercises. A legend gives a group of related controls one name. A select permits a single choice among options without creating a long set of tab stops.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.12 (LAB: Starting lineup (HTML)), chapter PDF p. 88. The printed activity heading anchors the subject. The exercise below is an original practice problem.

## Your attempt

Create a fieldset with the legend First shift, and a visible Station label for a select with Pond, Ridge and Yard. Set the submitted values to pond, ridge and yard. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.12-order-a-shift-roster/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Associate the group name with the fieldset and the control name with the select.

<details>
<summary>Second hint after another attempt</summary>

Navigate with Tab, choose Ridge using the keyboard and confirm its value.

</details>
</details>

## Check and explain

Navigate with Tab, choose Ridge using the keyboard and confirm its value. From the course directory run `npm test -- 3.12`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why do the group name and the control label convey different information? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a new roster with two shifts and distinct option sets. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
