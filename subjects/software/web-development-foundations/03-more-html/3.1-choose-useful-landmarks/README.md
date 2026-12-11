# Choose useful landmarks

An HTML document with a heading and links. Bring a keyboard for the form exercises. A container may simply group styles, or it can describe a landmark. A reader can jump straight to main content and then explore supporting notes in a complementary region.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.1 (HTML containers), chapter PDF p. 1. 

## Your attempt

Convert the two neutral containers into one main region and one complementary region. Keep each heading with its existing text. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.1-choose-useful-landmarks/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Identify what someone came to read and what adds secondary context.

<details>
<summary>Second hint after another attempt</summary>

Inspect the accessibility tree. Main should contain Survey and the complementary region should contain Equipment note.

</details>
</details>

## Check and explain

Inspect the accessibility tree. Main should contain Survey and the complementary region should contain Equipment note. From the course directory run `npm test -- 3.1`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which part should stay available when a reader skips straight to the main landmark? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Mark up a timetable with a separate note about holiday service. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
