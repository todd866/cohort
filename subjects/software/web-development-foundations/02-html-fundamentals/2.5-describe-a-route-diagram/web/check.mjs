export default async function check(page, assert) {
  const image = page.locator("#work img");
  const alt = await image.getAttribute("alt");
  assert.ok(alt?.trim().length >= 8 && alt.trim() !== "Field route", "Describe the route in context inside the image's alt attribute.");
  assert.equal(await page.getByRole("img", { name: alt }).count(), 1, "Check the accessible image name.");
  assert.ok(await image.evaluate(node => node.complete && node.naturalWidth > 0), "Verify the local image source.");
}
