export default async function check(page, assert) {
  const field = page.getByRole("spinbutton", { name: "Capacity" });
  assert.equal(await field.count(), 1, "Use a labeled number control.");
  for (const [value, expected] of [["1", false], ["2", true], ["8", true], ["9", false], ["4.5", false]]) {
    await field.fill(value);
    assert.equal(await field.evaluate(node => node.checkValidity()), expected, "Check both bounds and the whole-number step for " + value);
  }
}
