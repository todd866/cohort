export default async function check(page, assert) {
  const weights = await page.locator("#work p").evaluateAll(nodes =>
    nodes.map(node => Number(getComputedStyle(node).fontWeight)));
  const meetsObjective = weights.length === 3 && weights[0] >= 700 && weights[1] < 700 && weights[2] >= 700;
  assert.ok(meetsObjective, "Compare the class values of the three paragraphs.");
}
