# Connect style and behavior

An HTML document with a heading and links. Bring a keyboard for the form exercises. A stylesheet sets presentation; a script can respond to an event. The same text can become easier to see without changing what happens when a button is pressed.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.6 (&lt;script&gt; and &lt;style&gt;), chapter PDF p. 56. 

## Your attempt

Use the supplied small CSS and JavaScript files. Link both to the page so the status is bold and pressing Refresh updates Wait to Live. Predict what disabling each link will do. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.6-connect-style-and-behavior/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the two supplied files. Determine which HTML element loads each resource.

<details>
<summary>Second hint after another attempt</summary>

Check the original status weight, then activate Refresh and compare its text.

</details>
</details>

## Check and explain

Check the original status weight, then activate Refresh and compare its text. From the course directory run `npm test -- 3.6`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

How would developer tools help distinguish a missing styling resource from a missing event handler? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Pair a different visual cue with a new button and disable each resource independently. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
