export default async function check(page, assert) {
  const radios = page.getByRole("radio");
  const boxes = page.getByRole("checkbox");
  assert.equal(await radios.count(), 2, "Add two labeled radio options.");
  assert.equal(await boxes.count(), 2);
  assert.ok(await radios.evaluateAll(items => items.every(i => i.name === "route" && i.labels.length)));
  assert.ok(await boxes.evaluateAll(items => items.every(i => i.labels.length)));
  for (const item of await radios.all()) await item.check();
  for (const item of await boxes.all()) await item.check();
  assert.equal(await page.locator("input[type=radio]:checked").count(), 1);
  assert.equal(await page.locator("input[type=checkbox]:checked").count(), 2);
}
