// Deterministic behavioral contract for the web Riemann-sum variant.
// Expected values mirror the verified Python reference implementation.
// While starter functions throw "not yet implemented" the affected tests
// are skipped; a wrong implementation fails.
import test from "node:test";
import assert from "node:assert/strict";
import {
  partitionWidth,
  partitionPoints,
  samplePoint,
  rectangleArea,
  riemannSum,
} from "../src/riemann.js";

function learner(t, fn) {
  try {
    fn();
  } catch (err) {
    if (err instanceof Error && err.message.includes("not yet implemented")) {
      t.skip("implement this function in src/riemann.js");
      return;
    }
    throw err;
  }
}

const EPS = 1e-12;
const approx = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < EPS, `expected ${expected}, got ${actual}`);

test("partition width and nonzero start", (t) => {
  learner(t, () => {
    approx(partitionWidth(2, 8, 3), 2);
    assert.deepEqual(partitionPoints(2, 8, 3), [2, 4, 6, 8]);
  });
});

test("left right and midpoint samples", (t) => {
  learner(t, () => {
    approx(samplePoint(2, 8, 3, 0, "left"), 2);
    approx(samplePoint(2, 8, 3, 1, "left"), 4);
    approx(samplePoint(2, 8, 3, 1, "right"), 6);
    approx(samplePoint(2, 8, 3, 1, "midpoint"), 5);
    approx(samplePoint(2, 8, 3, 2, "right"), 8);
  });
});

test("rectangle area", (t) => {
  learner(t, () => {
    approx(rectangleArea(() => 2, 2, 4, 3), 4);
  });
});

test("constant function for every sample rule", (t) => {
  learner(t, () => {
    for (const method of ["left", "right", "midpoint"]) {
      approx(riemannSum(() => 3, 2, 6, 4, method), 12);
    }
  });
});

test("increasing and decreasing functions", (t) => {
  learner(t, () => {
    approx(riemannSum((x) => x, 1, 5, 4, "left"), 10);
    approx(riemannSum((x) => x, 1, 5, 4, "right"), 14);
    approx(riemannSum((x) => 5 - x, 1, 5, 4, "midpoint"), 8);
  });
});

test("known midpoint value", (t) => {
  learner(t, () => {
    approx(riemannSum((x) => x * x, 0, 2, 2, "midpoint"), 2.5);
  });
});

test("zero partition count is rejected", (t) => {
  let err;
  try {
    partitionWidth(1, 3, 0);
  } catch (caught) {
    err = caught;
  }
  if (err && err.message.includes("not yet implemented")) {
    t.skip("implement this function in src/riemann.js");
    return;
  }
  assert.ok(err instanceof Error, "partitionWidth must reject n = 0");
});
