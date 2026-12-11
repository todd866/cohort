export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => (() => { const gate = document.querySelector(".gate"); const trail = document.querySelector(".trail"); const a = gate.getBoundingClientRect(), b = trail.getBoundingClientRect(); const left = Math.max(a.left,b.left), right = Math.min(a.right,b.right), top = Math.max(a.top,b.top), bottom = Math.min(a.bottom,b.bottom); return right > left && bottom > top && document.elementFromPoint((left+right)/2,(top+bottom)/2) === gate; })());
  assert.ok(meetsObjective, "Inspect the positioned labels and compare their stacking levels.");
}
