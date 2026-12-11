# Print markup as text

An HTML file you can open in a browser and the distinction between a tag and its text. An HTML character reference can represent a character the parser normally interprets as markup. A tutorial may need to show a tag's spelling without inserting that element.

The reading for this objective is *Web Development Foundations*, zyBooks WGUD276v3, chapter 2, §2.9 (Special characters), chapter PDF p. 72. 

## Your attempt

Make the code sample display the literal characters `<gate> & <rail>`. Preserve the surrounding code element and avoid creating elements named gate or rail. Predict the outcome on paper before editing or inspecting a result.

Open [index.html](web/index.html) in your editor. From the [course directory](../../README.md), follow the [first-session setup](../../first-session.md) and run `npm run preview`. Open [this lab on localhost](http://127.0.0.1:8027/02-html-fundamentals/2.9-print-markup-as-text/web/). Save edits and refresh the page.

<details>
<summary>First hint</summary>

Compare the text you want a reader to see with the characters the HTML parser reads.

<details>
<summary>Second hint after another attempt</summary>

The code sample should display both angle brackets and the ampersand; inspect its children as well as its text.

</details>
</details>

## Check and explain

The code sample should display both angle brackets and the ampersand; inspect its children as well as its text. From the course directory run `npm test -- 2.9`. The untouched starter should fail this behavior check. The message identifies the next edit to investigate.

Why does a code element alone fail to protect angle brackets from the HTML parser? Write your explanation beside your dated prediction. If you used a hint, note which one.

<details>
<summary>Open a new variation on another day</summary>

Make a sample display a closing tag followed by two less-than symbols. Make a new prediction and record the result before revisiting these hints.

</details>

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, authored the example, prompts, starter and checks. The implementation, explanation and independent variation belong to the learner. [Chapter coverage](../README.md)
