export default async function check(page, assert) {
  for (const [width, filename, pixels] of [[360, "field-map.png", 320], [820, "field-map-wide.png", 640]]) {
    await page.setViewportSize({ width, height: 650 });
    await page.reload();
    const image = page.getByRole("img");
    assert.ok(await image.evaluate((n, goal) => n.currentSrc.endsWith("/"+goal.filename) && n.naturalWidth === goal.pixels && n.getBoundingClientRect().right <= innerWidth, { filename, pixels }), "Inspect the selected source at " + width + "px.");
  }
}
