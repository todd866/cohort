export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => (() => { const s = getComputedStyle(document.querySelector(".report")); return s.fontSize === "18px" && parseFloat(s.lineHeight) >= 27 && parseFloat(s.lineHeight) <= 31; })());
  assert.ok(meetsObjective, "Compute one possible ratio from the supplied size and line-height range.");
}
