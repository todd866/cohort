export default async function check(page, assert) {
  const card = page.locator("article");
  assert.equal(await card.getByRole("heading", { name: "Wind wheel" }).count(), 1, "Give the work its own heading and article.");
  assert.ok((await card.innerText()).includes("Mira"));
  await card.getByRole("link", { name: "Build notes" }).click();
  assert.equal(new URL(page.url()).hash, "#notes");
}
