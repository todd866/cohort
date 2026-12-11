export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => {
    const caution = getComputedStyle(document.querySelector(".caution"));
    const ordinary = getComputedStyle(document.querySelector("#work p:last-child"));
    return caution.borderLeftStyle === "solid" &&
      Number.parseFloat(caution.borderLeftWidth) >= 4 &&
      Number.parseFloat(caution.paddingLeft) > 0 &&
      Number.parseFloat(ordinary.borderLeftWidth) === 0;
  });
  assert.ok(meetsObjective, "Identify the caution class. Then examine both border and the distance between border and text.");
}
