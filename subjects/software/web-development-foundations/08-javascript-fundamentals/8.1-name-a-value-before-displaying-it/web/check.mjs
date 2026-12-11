export default async function check(page, assert) {
  const input = page.getByLabel("Input");
  const result = page.locator("output");
  for (const [given, expected] of [["Fen","Station Fen"],["North Gate","Station North Gate"]]) {
    await input.fill(given);
    await page.getByRole("button", { name: "Run" }).click();
    assert.equal(await result.innerText(), expected, "Trace the result for input " + JSON.stringify(given));
  }
}
