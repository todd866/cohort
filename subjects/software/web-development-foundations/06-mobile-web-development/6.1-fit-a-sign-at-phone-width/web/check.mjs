export default async function check(page, assert) {
  for (const width of [320, 960]) {
    await page.setViewportSize({ width, height: 640 });
    const sign = page.locator(".sign");
    assert.ok(await sign.evaluate(n => n.scrollWidth <= n.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth && n.getBoundingClientRect().width <= 431 && n.innerText.includes("bridge")), "Measure the sign and the whole page at " + width + "px.");
  }
}
