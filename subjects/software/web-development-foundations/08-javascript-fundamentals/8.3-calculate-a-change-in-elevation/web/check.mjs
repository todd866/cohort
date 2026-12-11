export default async function check(page, assert) {
  const input = page.getByLabel("Input");
  const result = page.locator("output");
  for (const [given, expected] of [["128","8 m"],["114","-6 m"],["120","0 m"]]) {
    await input.fill(given);
    await page.getByRole("button", { name: "Run" }).click();
    assert.equal(await result.innerText(), expected, "Trace the result for input " + JSON.stringify(given));
  }
}
