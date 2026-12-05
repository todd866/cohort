# Web lab workspace

Browser-native JavaScript variants of the mathematics exercises, with
interactive canvas visualizations driven by the learner's own implementation.
No build step, no dependencies: ES modules + the Node.js built-in test runner.

## Quickstart

```
cd labs/web/exercises/calculus/ii/chapter-02/section-2.1/riemann-sums
npm test
```

For the visualization once tests pass, serve the directory (ES module
imports are blocked under `file://` in browsers):

```
cd exercises/calculus/ii/chapter-02/section-2.1/riemann-sums
python -m http.server 8000
```

then open http://localhost:8000/index.html .
Unimplemented starter functions skip in the harness; wrong ones fail.
Implement `src/riemann.js` yourself — hints in `hints/` reveal one level at
a time.

## Tooling

- Node.js 20+ for the test runner (verified with Node 24); any modern browser
  for the demo page.
- JetBrains WebStorm: open the exercise directory; `node --test` runs are
  supported natively.
