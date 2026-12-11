export default async function check(page, assert) {
  const links = page.locator("nav a");
  for (const link of await links.all()) {
    const name = await link.innerText();
    await link.click();
    const heading = page.getByRole("heading", { name, exact: true });
    assert.ok(await heading.evaluate(node => node.matches(":target")), "Check the target id on the " + name + " heading.");
  }
  const ids = await page.locator("[id]").evaluateAll(nodes => nodes.map(n => n.id));
  assert.equal(new Set(ids).size, ids.length, "Each id must identify one element.");
}
