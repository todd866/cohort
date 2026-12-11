export default async function check(page, assert) {
  const initial = new URL(page.url());
  await page.getByRole("link", { name: "Log" }).click();
  const target = new URL(page.url());
  assert.equal(target.origin, initial.origin, "Keep the link inside this document.");
  assert.equal(target.pathname, initial.pathname, "Keep the same page path.");
  assert.equal(target.search, initial.search, "Keep the document's query unchanged.");
  assert.equal(target.hash, "#north", "Check the target id in the link destination.");
}
