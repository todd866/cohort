export default async function check(page, assert) {
  const items = page.locator("li");
  const states = () => items.evaluateAll(nodes => nodes.map(n => Number(getComputedStyle(n).fontWeight) >= 700));
  assert.deepEqual(await states(), [true, false, false], "Style only the marked task.");
  await page.locator("ul").evaluate(list => list.append(list.firstElementChild));
  assert.deepEqual(await states(), [false, false, true]);
}
