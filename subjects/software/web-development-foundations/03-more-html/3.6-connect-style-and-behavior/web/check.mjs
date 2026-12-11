export default async function check(page, assert) {
  const status = page.locator("#reading");
  assert.ok(await status.evaluate(n => Number(getComputedStyle(n).fontWeight) >= 600), "Connect the supplied stylesheet.");
  await page.getByRole("button", { name: "Refresh" }).click();
  assert.equal(await status.innerText(), "Live", "Connect the script after the document can supply its elements.");
}
