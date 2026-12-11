// This check inspects the supplied demonstration. It does not grade the paper response.
export const observe = true;

export default async function check(page, assert) {
  const pageResponse = await page.reload();
  assert.ok(pageResponse, "Reloading the page should produce a document response.");
  assert.equal(pageResponse.status(), 200);
  const logURL = new URL("missing-log.html", page.url()).href;
  const response = page.waitForResponse((item) => item.url() === logURL && item.request().isNavigationRequest());
  await page.getByRole("link", { name: "Request missing log" }).click();
  const missing = await response;
  assert.equal(missing.request().method(), "GET");
  assert.equal(missing.status(), 404);
}
