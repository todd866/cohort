export default async function check(page, assert) {
  await page.reload();
  assert.equal(await page.getByRole("heading").innerText(), "Open studio", "Save the edit in index.html before reloading.");
}
