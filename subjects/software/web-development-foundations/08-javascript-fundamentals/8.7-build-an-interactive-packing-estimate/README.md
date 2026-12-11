# Build an interactive packing estimate

A browser and its JavaScript console. Keep a paper trace beside the editor. A pure function can calculate a value without accessing the document. An event handler can reuse that function after a click or native keyboard activation. For a different example, a group of 7 occupying boats with 3 seats needs a third boat even though it carries only one person.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 8, §8.7 (Functions), chapter PDF p. 54. 

## Your attempt

Implement cratesFor(count, capacity) for nonnegative whole counts and positive capacities. The form asks how many sample tubes are ready and how many fit in a crate. Return the least whole number of crates needed, including zero for zero tubes. Predict an exact fit and an extra-tube case. Predict the outcome on paper before editing or inspecting a result.

Open [starter.js](web/starter.js) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/08-javascript-fundamentals/8.7-build-an-interactive-packing-estimate/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Identify where the function receives two numbers and where the event handler displays the result. Trace both an exact multiple and one more.

<details>
<summary>Second hint after another attempt</summary>

Try counts 0, 8 and 9 with capacity 4, then change capacity to 5. Submit once with Enter using only the keyboard. Keep the input page in place.

</details>
</details>

## Check and explain

Try counts 0, 8 and 9 with capacity 4, then change capacity to 5. Submit once with Enter using only the keyboard. Keep the input page in place. From the course directory run `npm test -- 8.7`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What makes the arithmetic reusable outside a browser, and which part would need to change if the button were replaced? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Build a fresh seat estimator with a different fixed constraint. Predict its least-capacity edge case before opening this check. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
