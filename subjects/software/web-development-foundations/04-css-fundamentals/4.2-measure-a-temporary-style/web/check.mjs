export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => getComputedStyle(document.querySelector(".sample")).borderTopWidth === "6px" && getComputedStyle(document.querySelector(".sample")).borderTopStyle === "solid");
  assert.ok(meetsObjective, "Compare the temporary rule in Styles with the selector in the saved file.");
}
