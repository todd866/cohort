export default async function check(page, assert) {
  await page.setViewportSize({ width: 320, height: 650 });
  const field = page.getByLabel("Name for pickup");
  await page.locator("label").click();
  assert.ok(await field.evaluate(n => n === document.activeElement));
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").innerText(), "Reserve");
  for (const node of [field, page.getByRole("button")]) {
    const box = await node.boundingBox();
    assert.ok(box.height >= 38 && box.x >= 0 && box.x + box.width <= 320, "Measure both controls at 320px; increase their usable height.");
  }
}
