export default async function check(page, assert) {
  const cards = await page.locator("article").evaluateAll(ns => ns.map(n => n.getBoundingClientRect().toJSON()));
  assert.ok(cards[1].x > cards[0].x && cards[1].y === cards[0].y, "Place both report cards on the same row.");
  const links = await page.locator("article a").evaluateAll(ns => ns.map(n => n.getBoundingClientRect().bottom));
  assert.ok(Math.abs(links[0]-links[1]) <= 1, "Compare the vertical positions of the two action links.");
  const fen = page.getByRole("link", { name: "Fen notes" });
  const hill = page.getByRole("link", { name: "Hill notes" });
  await fen.focus();
  await page.keyboard.press("Tab");
  assert.ok(await hill.evaluate(node => node === document.activeElement), "Tab should move from Fen notes to Hill notes.");
}
