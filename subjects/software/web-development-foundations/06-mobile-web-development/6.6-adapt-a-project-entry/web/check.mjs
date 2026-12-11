export default async function check(page, assert) {
  for (const width of [320, 850]) {
    await page.setViewportSize({ width, height: 650 });
    const image = await page.locator("article img").boundingBox();
    const text = await page.locator("article div").boundingBox();
    assert.ok(width === 320 ? image.y+image.height <= text.y+1 : image.x+image.width <= text.x+1, "Compare image and description at " + width + "px.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.reload();
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").innerText(), "Project notes");
  }
}
