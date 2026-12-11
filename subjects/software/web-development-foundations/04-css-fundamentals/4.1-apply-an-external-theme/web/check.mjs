export default async function check(page, assert) {
  const meetsObjective = await page.locator("h1").evaluate(heading => {
    const style = getComputedStyle(heading);
    return style.borderBottomWidth === "3px" && style.borderBottomStyle === "solid";
  });
  assert.ok(meetsObjective, "Inspect the stylesheet link in the head and its file path.");
}
