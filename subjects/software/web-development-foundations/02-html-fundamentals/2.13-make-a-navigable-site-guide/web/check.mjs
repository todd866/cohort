export default async function check(page, assert) {
  const nav = page.getByRole("navigation");
  for (const [name, hash] of [["Station", "#station"], ["Garden", "#garden"]]) {
    const link = nav.getByRole("link", { name, exact: true });
    await link.press("Enter");
    assert.equal(new URL(page.url()).hash, hash, "Follow the named link to its fragment.");
    const heading = page.getByRole("heading", { name, exact: true });
    assert.ok(await heading.evaluate(node => node.matches(":target")), "Give the matching heading a real destination id.");
  }
}
