export default async function check(page, assert) {
  const figures = page.locator("figure");
  assert.equal(await figures.count(), 2, "Group each view and its caption in a figure.");
  const captions = await figures.locator("figcaption").allTextContents();
  assert.equal(new Set(captions.map(t => t.trim()).filter(Boolean)).size, 2);
  assert.ok(await figures.locator("img").evaluateAll(images => images.length === 2 && images.every(image => image.alt.trim() && image.naturalWidth > 0)));
}
