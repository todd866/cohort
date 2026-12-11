# Read a local HTTP exchange

Use a browser with developer tools and a terminal. Opening the lab page makes one document request. Following its log link makes a second document request. Each address has its own response status.

Reading for this objective: *Web Development Foundations*, zyBooks WGUD276v3, chapter 1, §1.3 (HTTP), chapter PDF p. 20. 

## Your attempt

Predict the status for this page and for the deliberately missing log. Open Network in developer tools, turn on Preserve log, refresh, then follow the missing-log link. Record method, path and status for both requests. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/01-introduction-to-web-programming/1.3-read-a-local-http-exchange/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Select the row for the document itself before looking at any other row.

<details>
<summary>Second hint after another attempt</summary>

The existing page returns HTTP 200. The requested missing log returns 404.

</details>
</details>

## Check and explain

The existing page returns HTTP 200. The requested missing log returns 404. From the course directory run `npm test -- 1.3`. This observation check runs on the supplied fixture. Your prediction and explanation go in your own notebook.

Why does the second response arrive separately from the first? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Request a differently named missing log and compare the method and status. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
