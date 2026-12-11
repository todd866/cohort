export default async function check(page, assert) {
  const originalUrl = page.url();
  const status = page.getByRole("status");
  const button = page.getByRole("button", { name: "Mark ready" });
  assert.equal(await status.innerText(), "Waiting", "Start with Waiting before activation.");
  await button.click();
  assert.equal(await status.innerText(), "Ready", "Connect pointer activation to the status update.");
  assert.equal(page.url(), originalUrl);

  // Start over so success with the pointer cannot mask a disconnected keyboard action.
  await page.reload();
  assert.equal(await status.innerText(), "Waiting");
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").getAttribute("id"), "dispatch");
  await page.keyboard.press("Space");
  assert.equal(await status.innerText(), "Ready", "Listen for keyboard activation and update the status text.");
  assert.equal(page.url(), originalUrl);
}
