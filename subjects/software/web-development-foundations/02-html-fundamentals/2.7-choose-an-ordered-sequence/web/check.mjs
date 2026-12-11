export default async function check(page, assert) {
  const steps = (await page.locator("#work ol > li").allInnerTexts()).map(step => step.trim());
  assert.deepEqual(steps, ["Zero the scale", "Place the mass", "Record the result"], "Give each step one ordered list item.");
}
