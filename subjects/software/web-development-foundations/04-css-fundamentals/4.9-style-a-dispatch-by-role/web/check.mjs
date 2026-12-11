export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => getComputedStyle(document.querySelector(".byline")).fontStyle === "italic" && getComputedStyle(document.querySelector(".story")).fontStyle === "normal" && getComputedStyle(document.querySelector("h1")).fontStyle === "normal");
  assert.ok(meetsObjective, "Inspect the class on the byline rather than targeting its position in the source.");
}
