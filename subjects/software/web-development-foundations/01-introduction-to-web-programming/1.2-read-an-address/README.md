# Read an address

A browser, a terminal and the ability to open, save and refresh a text file. A URL names a resource. In `https://example.org/atlas?view=map#legend`, the fragment selects a location inside the document; the path identifies the resource on the host.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.2 (IP addresses, domain names, and URLs), chapter PDF p. 9. 

## Your attempt

Label scheme, host, port, path and fragment in the preview address. Give the Log link a fragment so it jumps to the heading named north. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.2-read-an-address/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Inspect the target heading's id and the link's current href.

<details>
<summary>Second hint after another attempt</summary>

Activating Log should keep the same pathname and set the address fragment to `#north`.

</details>
</details>

## Check and explain

Activating Log should keep the same pathname and set the address fragment to `#north`. From the course directory run `npm test -- 1.2`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

What would a different port change about the address? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Add a second station to the page and navigate directly to its heading. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
