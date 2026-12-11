export default async function check(page, assert) {
  const grid = page.locator(".cards");
  const sizes = await grid.evaluate(container => {
    const style = getComputedStyle(container);
    // Resolved grid track sizes measure the tracks even when the individual cards are shorter or narrower.
    const pixels = tracks => [...tracks.matchAll(/([\d.]+)px/g)].map(match => Number(match[1]));
    return { mode: style.display, columns: pixels(style.gridTemplateColumns), rows: pixels(style.gridTemplateRows) };
  });
  assert.equal(sizes.mode, "grid", "Use a two-column grid on the cards container.");
  assert.equal(sizes.columns.length, 2);
  assert.equal(sizes.rows.length, 2);
  assert.ok(Math.abs(sizes.columns[0]-sizes.columns[1]) <= 1, "Measure the widths of both grid tracks.");
  const [a,b,c,d] = await grid.locator("article").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
  assert.ok(a.x === c.x && b.x === d.x && a.y === b.y && c.y === d.y && b.x > a.x && c.y > a.y);
  assert.ok(b.x-a.x-sizes.columns[0] >= 7.99 && c.y-a.y-sizes.rows[0] >= 7.99, "Measure at least 8 CSS pixels between tracks in both directions.");
}
