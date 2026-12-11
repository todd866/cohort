export default async function check(page, assert) {
  for (const width of [320, 639, 640, 900]) {
    await page.setViewportSize({ width, height: 670 });
    const [a,b] = await page.locator("article").evaluateAll(ns => ns.map(n => n.getBoundingClientRect().toJSON()));
    assert.ok(width < 640 ? a.y < b.y && a.x === b.x : a.y === b.y && a.x < b.x, "Check the two card positions at " + width + "px.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("link", { name: "Fen notes" }).focus();
    await page.keyboard.press("Tab");
    assert.ok(await page.getByRole("link", { name: "Hill notes" }).evaluate(node => node === document.activeElement), "Keep the same focus order at " + width + "px.");
  }
}
