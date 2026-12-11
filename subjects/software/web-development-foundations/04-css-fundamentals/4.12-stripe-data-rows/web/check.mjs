export default async function check(page, assert) {
  const pattern = () => page.locator("tbody tr").evaluateAll(rows => rows.map(r => getComputedStyle(r).backgroundColor));
  const [first, second, third] = await pattern();
  assert.ok(first === third && first !== second, "Check distinct alternating tbody row backgrounds.");
  const head = await page.locator("thead tr").evaluate(r => getComputedStyle(r).backgroundColor);
  assert.ok(![first, second].includes(head), "Give the header a separate background.");
  await page.locator("tbody").evaluate(body => body.prepend(body.lastElementChild));
  assert.deepEqual(await pattern(), [first, second, third]);
}
