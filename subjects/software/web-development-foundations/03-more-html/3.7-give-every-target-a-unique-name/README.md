# Give every target a unique name

An HTML document with a heading and links. Bring a keyboard for the form exercises. An id identifies one element within a document. Reusing an id makes it unclear which target a link should reach. A link may appear to work while landing on the wrong marker.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.7 (HTML developer guidelines), chapter PDF p. 58. 

## Your attempt

Both navigation links initially lead to Dock. Give Gate a unique id and repair its link. Keep the station headings and link text; each link should lead to its matching heading. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.7-give-every-target-a-unique-name/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Match links to targets by their visible subject before naming the ids.

<details>
<summary>Second hint after another attempt</summary>

Click each link in order and inspect the heading at the URL fragment.

</details>
</details>

## Check and explain

Click each link in order and inspect the heading at the URL fragment. From the course directory run `npm test -- 3.7`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which test catches a duplicate id even when the first link happens to work? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Create a three-stop guide, change one heading id, and document how you find its stale link. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
