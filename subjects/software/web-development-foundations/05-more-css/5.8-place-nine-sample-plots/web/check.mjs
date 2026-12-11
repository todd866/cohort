export default async function check(page, assert) {
  const layout = page.locator(".plots");
  const widths = await layout.evaluate(node => {
    const style = getComputedStyle(node);
    return style.display === "grid"
      ? [...style.gridTemplateColumns.matchAll(/([\d.]+)px/g)].map(match => Number(match[1]))
      : [];
  });
  assert.equal(widths.length, 3, "Give the sample container three grid tracks.");
  assert.ok(Math.max(...widths)-Math.min(...widths) <= 1, "Compare the widths of all three tracks.");
  const cells = await layout.locator("span").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
  assert.equal(cells.length, 9);
  assert.ok(new Set(cells.map(p => p.x)).size === 3 && new Set(cells.map(p => p.y)).size === 3);
  assert.ok(cells[1].x === cells[4].x && cells[4].x === cells[7].x && cells[1].x-cells[0].x > widths[0]);
}
