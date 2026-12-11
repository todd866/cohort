# Your first browser and Node.js session

Install Node.js 20+ with npm for the tests and local preview. Open a terminal at the repository root.

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/web
node --version
npm --version
node
```

At the Node prompt enter `2 ** 3` and expect `8`. Enter `.exit` to return to the shell. Open [src/riemann.js](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/web/src/riemann.js) and run the project scripts from its parent project directory.

```sh
npm test
npm run preview
```

Open `http://127.0.0.1:8000/` in a browser. Initially the page draws the curve and shows a message naming the unfinished file. When your functions are ready, change the number of rectangles or sampling rule to redraw. Ctrl+C stops the preview. Run `npm test` again from a fresh terminal in this directory after changing the starter. Untouched functions skip. Wrong answers fail. If the page opens without running the module from a file URL, use the local HTTP address above. [MDN, JavaScript modules and local testing](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules#troubleshooting) and [Node.js test runner](https://nodejs.org/api/test.html) (accessed 2026-12-09).

First-session instructions and sample commands by OpenAI Codex, 2026-12-09. You own the exercise implementation and explanation.
