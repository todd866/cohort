# Constrain a numeric field

An HTML document with a heading and links. Bring a keyboard for the form exercises. A numeric input can express a range that a browser checks. With bounds of 3 and 6, 2 is too small even though it is a valid number.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.4 (Additional form widgets), chapter PDF p. 35. 

## Your attempt

Add a labeled numeric Capacity field for whole teams of 2 through 8. Predict validity for 1, 2, 8 and 9 before entering them. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.4-constrain-a-numeric-field/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Check how the minimum and maximum interact with exact boundary values.

<details>
<summary>Second hint after another attempt</summary>

Enter the four values and compare the browser's validity state with your list.

</details>
</details>

## Check and explain

Enter the four values and compare the browser's validity state with your list. From the course directory run `npm test -- 3.4`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why should testing only the middle value leave you uncertain about the boundaries? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create a room reservation for 5 to 12 people and test one value beyond each side. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
