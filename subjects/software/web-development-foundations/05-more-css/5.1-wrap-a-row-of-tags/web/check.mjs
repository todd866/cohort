export default async function check(page, assert) {
  const row = page.locator(".tags");
  assert.ok(await row.evaluate(node => {
    const style = getComputedStyle(node);
    return style.display === "flex" && style.flexWrap === "wrap" && style.columnGap === "8px";
  }), "Enable wrapping and measure an 8px gap between adjacent tags.");
  const tops = () => row.locator("span").evaluateAll(tags => tags.map(t => t.getBoundingClientRect().top));
  let positions = await tops();
  assert.ok(positions[0] === positions[1] && positions[2] > positions[0]);
  await row.evaluate(n => n.style.width = "360px");
  positions = await tops();
  assert.equal(new Set(positions).size, 1);
}
