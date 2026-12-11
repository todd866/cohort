export default async function check(page, assert) {
  const heading = page.locator(".exhibit h2");
  for (const color of ["rgb(16, 78, 57)", "rgb(44, 20, 132)"]) {
    await page.locator(".exhibit").evaluate((node, value) => node.style.setProperty("--ink", value), color);
    assert.ok(await heading.evaluate((node, value) => {
      const style = getComputedStyle(node);
      return style.color === value && style.borderBottomColor === value &&
        style.borderBottomWidth === "2px" && style.borderBottomStyle === "solid";
    }, color), "Check the heading and its solid bottom border after changing the token.");
  }
}
