export default async function check(page, assert) {
  const names = ["Start", "Route", "Contact"];
  const nav = page.getByRole("navigation");
  const links = names.map(name => nav.getByRole("link", { name, exact: true }));
  for (const width of [320, 800]) {
    await page.setViewportSize({ width, height: 650 });
    await page.reload();
    const boxes = await Promise.all(links.map(link => link.boundingBox()));
    assert.ok(boxes.every(Boolean), "Keep all three links visible at " + width + "px.");
    if (width === 320) {
      assert.ok(boxes.slice(1).every((box, i) => box.y >= boxes[i].y + boxes[i].height - 0.5),
        "Stack Start, Route and Contact in that order at 320px.");
    } else {
      const sharedTop = Math.max(...boxes.map(box => box.y));
      const sharedBottom = Math.min(...boxes.map(box => box.y + box.height));
      assert.ok(sharedTop < sharedBottom, "Place all three links in a single row at 800px.");
      assert.ok(boxes.slice(1).every((box, i) => box.x >= boxes[i].x + boxes[i].width - 0.5),
        "Lay out Start, Route and Contact from left to right at 800px.");
    }

    await page.getByRole("heading", { level: 1 }).click();
    for (const link of links) {
      await page.keyboard.press("Tab");
      assert.ok(await link.evaluate(node => node === document.activeElement),
        "Use Tab to reach Start, Route and Contact in order at " + width + "px.");
    }
  }
}
