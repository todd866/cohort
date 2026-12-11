export default async function check(page, assert) {
  const browser = page.context().browser();
  const mobile = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, deviceScaleFactor: 2 });
  try {
    const tab = await mobile.newPage();
    await tab.goto(page.url());
    const actual = await tab.evaluate(() => ({ width: innerWidth, meta: document.querySelector('meta[name="viewport"]')?.content ?? "" }));
    assert.equal(actual.width, 375, "Compare the mobile layout viewport with the simulated device width.");
    assert.match(actual.meta, /width\s*=\s*device-width/i);
    assert.match(actual.meta, /initial-scale\s*=\s*1(?:\.0)?\b/i);
    assert.doesNotMatch(actual.meta, /user-scalable\s*=\s*(no|0)\b|maximum-scale\s*=\s*1(?:\.0)?\b/i);
  } finally {
    await mobile.close();
  }
}
