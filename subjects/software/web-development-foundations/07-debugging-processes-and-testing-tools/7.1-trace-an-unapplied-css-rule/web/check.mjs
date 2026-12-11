export default async function check(page, assert) {
  const work = page.locator("#work");
  const alarms = work.locator("li.alarm");
  assert.equal(await alarms.count(), 1, "Keep the semantic alarm class on the original state row.");
  await alarms.evaluate(node => node.parentElement.append(node.cloneNode(true)));
  const observations = await work.locator("li").evaluateAll(items => items.map(n => { const s = getComputedStyle(n); return [s.borderLeftStyle, s.borderLeftWidth]; }));
  assert.deepEqual(observations, [["none", "0px"], ["solid", "4px"], ["solid", "4px"]], "Check which class the loaded rule actually matches; compare a second alarm.");
}
