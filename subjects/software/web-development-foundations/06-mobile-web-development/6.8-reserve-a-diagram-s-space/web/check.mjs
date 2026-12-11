export default async function check(page, assert) {
  const image = page.getByRole("img");
  assert.equal(await image.getAttribute("width"), "640", "Record the image's intrinsic pixel width.");
  assert.equal(await image.getAttribute("height"), "320");
  for (const width of [320, 900]) {
    await page.setViewportSize({ width, height: 600 });
    const b = await image.boundingBox();
    assert.ok(Math.abs(b.width/b.height-2) < .01 && b.x >= 0 && b.x+b.width <= width, "Preserve the ratio and constrain the image to its container.");
  }
}
