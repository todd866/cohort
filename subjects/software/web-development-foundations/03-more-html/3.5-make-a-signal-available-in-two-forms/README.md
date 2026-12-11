# Make a signal available in two forms

An HTML document with a heading and links. Bring a keyboard for the form exercises. Audio controls give listeners control over playback. A text description gives the same information when the sound cannot be played. In a signaling drill, rhythm and pitch can carry the message.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 3, §3.5 (Audio and video), chapter PDF p. 47. 

## Your attempt

Add a native audio player with controls for the provided signal.wav. Listen and write a short visible description of the sequence under a heading named Signal description. Leave autoplay off. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/03-more-html/3.5-make-a-signal-available-in-two-forms/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Listen for the number of short tones, the pause and the final change in pitch.

<details>
<summary>Second hint after another attempt</summary>

Try the native playback controls from a keyboard. Then read only the description and decide whether someone can reconstruct the pattern.

</details>
</details>

## Check and explain

Try the native playback controls from a keyboard. Then read only the description and decide whether someone can reconstruct the pattern. From the course directory run `npm test -- 3.5`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Which information in the description would be unnecessary if the clip contained speech instead? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Describe the rhythm of an original clapping pattern without relying on an audio file. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
