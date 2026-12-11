export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => Array.from(document.querySelectorAll(".routes p"), (p,i) => i % 2 ? parseFloat(getComputedStyle(p).marginLeft) === 0 : parseFloat(getComputedStyle(p).marginLeft) >= 12).every(Boolean));
  assert.ok(meetsObjective, "Trace the immediately preceding element for each paragraph.");
}
