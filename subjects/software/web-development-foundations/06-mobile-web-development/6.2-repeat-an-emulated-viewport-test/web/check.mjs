// This check inspects the supplied demonstration. It does not grade the paper response.
export const observe = true;

export default async function check(page, assert) {
  for (const [width, height, expected] of [[375, 667, 2], [900, 700, 1]]) {
    await page.setViewportSize({ width, height });
    const rows = await page.locator("nav a").evaluateAll(ns => new Set(ns.map(n => n.getBoundingClientRect().top)).size);
    assert.equal(rows, expected, "Recheck row count at " + width + " CSS pixels.");
  }
}
