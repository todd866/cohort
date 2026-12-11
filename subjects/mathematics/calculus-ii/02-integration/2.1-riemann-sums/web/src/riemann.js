// See the first-session guide in the project README for the preview and Node checks.
// E078 section 2.1 Riemann sums — independent web variant (starter).
//
// Learner-owned exercise: implement each function so `npm test` (node --test)
// passes. Hints live in hints/level-{1,2,3}.md; reveal one at a time.
// index.html imports these functions for the interactive rectangle demo.

/** Width of one subinterval when [a, b] is split into n equal parts. */
export function partitionWidth(a, b, n) {
  throw new Error("not yet implemented");
}

/** The n + 1 boundary points of the equal partition, ascending. */
export function partitionPoints(a, b, n) {
  throw new Error("not yet implemented");
}

/** Sample coordinate inside the index-th (0-based) subinterval for
 *  method "left", "right", or "midpoint". */
export function samplePoint(a, b, n, index, method) {
  throw new Error("not yet implemented");
}

/** Area of one rectangle: width times the function value at the sample. */
export function rectangleArea(f, left, right, sample) {
  throw new Error("not yet implemented");
}

/** Riemann sum of f over [a, b] with n subintervals. */
export function riemannSum(f, a, b, n, method) {
  throw new Error("not yet implemented");
}
