// This check inspects the supplied demonstration. It does not grade the paper response.
export const observe = true;

export default async function check(page, assert) {
  await page.setViewportSize({ width: 320, height: 600 });
  const overflows = () => document.documentElement.scrollWidth > document.documentElement.clientWidth;
  assert.ok(await page.evaluate(overflows));
  await page.setViewportSize({ width: 900, height: 600 });
  assert.equal(await page.evaluate(overflows), false);
}
