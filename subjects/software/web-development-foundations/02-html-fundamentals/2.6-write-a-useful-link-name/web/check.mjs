export default async function check(page, assert) {
  await page.getByRole("link", { name: /hours/i }).press("Enter", { timeout: 1800 });
  assert.equal(new URL(page.url()).hash, "#hours", "Use the heading id as the local destination.");
}
