export default async function check(page, assert) {
  const group = page.getByRole("group", { name: "First shift" });
  const select = group.getByRole("combobox", { name: "Station" });
  assert.equal(await select.count(), 1, "Provide both a named group and a labeled select.");
  const options = await select.locator("option").evaluateAll(items => items.map(item => [item.value, item.label.trim()]));
  assert.deepEqual(options, [["pond", "Pond"], ["ridge", "Ridge"], ["yard", "Yard"]], "Check each visible option label and submitted value.");
  await select.selectOption("pond");
  const possibleStops = await page.locator("a[href], button, input, select, textarea, [tabindex]").count();
  for (let attempt = 0; attempt <= possibleStops; attempt++) {
    await page.keyboard.press("Tab");
    if (await select.evaluate(node => node === document.activeElement)) break;
  }
  assert.ok(await select.evaluate(node => node === document.activeElement), "Make the station picker reachable with Tab.");
  await page.keyboard.press("ArrowDown");
  assert.equal(await select.inputValue(), "ridge");
}
