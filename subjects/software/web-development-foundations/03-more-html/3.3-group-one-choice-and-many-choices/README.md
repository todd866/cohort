# Group one choice and many choices

An HTML document with a heading and links. Bring a keyboard for the form exercises. Radio controls in the same named group represent alternatives. Checkboxes can record independent decisions. A route ticket can have one destination and multiple extras.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.3 (Common form widgets), chapter PDF p. 24. 

## Your attempt

Build two radio choices named route, and two independent checkboxes for equipment. Give every control its own visible label. Predict what remains selected after choosing each option in turn. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.3-group-one-choice-and-many-choices/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the name attributes of the two radio buttons.

<details>
<summary>Second hint after another attempt</summary>

Choose both radios in sequence, then select both equipment boxes. Count the checked controls in each group.

</details>
</details>

## Check and explain

Choose both radios in sequence, then select both equipment boxes. Count the checked controls in each group. From the course directory run `npm test -- 3.3`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which HTML choice enforces mutual exclusion without custom JavaScript? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a lunch form with one serving size and two optional toppings. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
