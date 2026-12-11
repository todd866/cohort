# Your first browser lab

Start at the repository root with Python 3.12+, Node 22+ and npm. Open an ordinary terminal in any editor.

```sh
cd subjects/software/web-development-foundations
python --version
node --version
npm --version
npm ci
npx playwright install chromium
npm run preview
```

Open [the local preview](http://127.0.0.1:8027/). Choose the chapter folder, topic folder and `web/`. A topic guide also gives the direct address. The browser reads these files from your machine. After an edit, save the file and refresh the tab. Ctrl+C in the preview terminal stops the server. If port 8027 is busy, use `python -m http.server 8028 --bind 127.0.0.1` here and change the port in the address.

In the browser developer tools, open Console, enter `2 ** 3` and expect `8`. Close developer tools to return to the page. Inspect a native button with Tab, activate it with Space or Enter, and widen or narrow the viewport with the device toolbar.

Open a second terminal in this same course directory. Run `npm run verify -- 1` to check the Chapter 1 starter pages in Chromium. Run `npm test -- 1.1` for one topic's focused behavior check. The setup command installs the Chromium build paired with the locked Playwright package. If the browser executable is missing, repeat the install command from this directory. Each practice guide identifies which starter behavior is supplied and which behavior you implement. Initial failures for unfinished edits give the next action. A passing browser check verifies observable behavior. Record your prediction and explain it in your notebook.

Browser workflows verified with Playwright 1.65.2 on 2026-12-09. Current browser guidance covers pinned browser downloads, keyboard semantics and emulated viewports. [Playwright browser installation](https://playwright.dev/docs/browsers#install-browsers) · [MDN, HTML and accessibility](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Accessibility/HTML) · [Chrome DevTools, Device Mode](https://developer.chrome.com/docs/devtools/device-mode/)
