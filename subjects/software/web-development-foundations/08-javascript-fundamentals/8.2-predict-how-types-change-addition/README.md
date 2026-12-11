# Predict how types change addition

A browser and its JavaScript console. Keep a paper trace beside the editor. The plus operator can combine text or add numeric values. Console input and form field values can have different types. For example, three numeric 2s sum to 6 while joining three text 2s displays 222.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.2 (JavaScript sandbox), chapter PDF p. 11. The print shows the online editor. This local starter provides an executable exercise.

## Your attempt

Use this isolated console trial. Predict both outputs for the supplied input before running it. Change the input to 10 and explain why the two lines still disagree. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.2-predict-how-types-change-addition/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect typeof on the input value before and after its numeric conversion.

<details>
<summary>Second hint after another attempt</summary>

Compare the Text and Number results for 6 and 10 with the values you wrote on paper.

</details>
</details>

## Check and explain

Compare the Text and Number results for 6 and 10 with the values you wrote on paper. From the course directory run `npm test -- 8.2`. This observation check runs on the supplied fixture. Your prediction and explanation go in your own notebook.

What observation would distinguish a string from a number when both display as 6? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Predict the behavior for an empty field and then for a decimal value. Keep your two predictions separate. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
