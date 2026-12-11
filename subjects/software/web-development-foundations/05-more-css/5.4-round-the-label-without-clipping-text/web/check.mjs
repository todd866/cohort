export default async function check(page, assert) {
  const target = page.locator(".tag");
  assert.ok(await target.evaluate(n => { const s = getComputedStyle(n); return parseFloat(s.borderTopLeftRadius) >= 8 && s.boxShadow !== "none"; }), "Check the radius and shadow of the tag itself.");
  await target.evaluate(n => { n.style.fontSize = "2rem"; });
  assert.ok(await target.evaluate(n => n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1));
}
