// This check inspects the supplied demonstration. It does not grade the paper response.
export const observe = true;

export default async function check(page, assert) {
  const input = page.getByLabel("Input");
  const result = page.locator("output");
  for (const [given, expected] of [["6","Text: 62 | Number: 8"],["10","Text: 102 | Number: 12"]]) {
    await input.fill(given);
    await page.getByRole("button", { name: "Run" }).click();
    assert.equal(await result.innerText(), expected, "Trace the result for input " + JSON.stringify(given));
  }
}
