// This check inspects the supplied demonstration. It does not grade the paper response.
export const observe = true;

export default async function check(page, assert) {
  await page.getByRole("link", { name: "Read the observation log" }).press("Enter");
  assert.equal(await page.title(), "Observation log");
  await page.goBack();
  assert.equal(await page.getByRole("heading").innerText(), "Dispatch");
}
