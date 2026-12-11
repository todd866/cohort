export default async function check(page, assert) {
  const original = page.url();
  const tubes = page.getByLabel("Tubes", { exact: true });
  const capacity = page.getByLabel("Tubes per crate");
  for (const [count, perCrate, expected] of [[0,4,0], [8,4,2], [9,4,3], [9,5,2]]) {
    await tubes.fill(String(count));
    await capacity.fill(String(perCrate));
    await capacity.press("Enter");
    assert.equal(await page.locator("output").innerText(), String(expected), "Trace the count and capacity for " + count + " tubes.");
    assert.equal(page.url(), original);
  }
}
