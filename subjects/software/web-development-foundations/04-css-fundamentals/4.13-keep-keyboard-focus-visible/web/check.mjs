export default async function check(page, assert) {
  const focusedStyle = async () => page.locator(":focus").evaluate(node => {
    const style = getComputedStyle(node);
    return style.outlineStyle === "solid" && Number.parseFloat(style.outlineWidth) >= 3 &&
      style.outlineColor === "rgb(19, 86, 118)";
  });
  for (const [key, name] of [["Tab", "Clear"], ["ArrowRight", "Muddy"], ["Tab", "Record"]]) {
    await page.keyboard.press(key);
    assert.ok(await page.getByLabel(name, { exact: true }).or(page.getByRole("button", { name, exact: true }))
      .evaluate(node => node === document.activeElement), "Check the focused control after " + key);
    assert.ok(await focusedStyle(), "Inspect the outline on " + name);
  }
}
