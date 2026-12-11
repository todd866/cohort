export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => (() => { const node = document.querySelector(".label"); const s = getComputedStyle(node); return s.boxSizing === "content-box" && s.width === "120px" && ["Top","Right","Bottom","Left"].every(edge => s["padding"+edge] === "10px" && s["border"+edge+"Width"] === "2px") && node.getBoundingClientRect().width === 144; })());
  assert.ok(meetsObjective, "Make a cross-section with separate content, padding and border layers.");
}
