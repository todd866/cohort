export default async function check(page, assert) {
  const board = page.locator(".board");
  for (const width of [850, 420]) {
    await page.setViewportSize({ width, height: 600 });
    const a = await board.boundingBox();
    const b = await page.locator(".marker").boundingBox();
    assert.ok(a && b, "Keep both board and marker visible before measuring their edges.");
    assert.ok(Math.abs((a.x+a.width)-(b.x+b.width)-12) < 1 && Math.abs(b.y-a.y-10) < 1, "Measure the marker from the board's top and right edges.");
  }
}
