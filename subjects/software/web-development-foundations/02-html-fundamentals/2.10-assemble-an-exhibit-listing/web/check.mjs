export default async function check(page, assert) {
  const articles = page.locator("article");
  assert.equal(await articles.count(), 2, "Mark each exhibit as one self-contained article.");
  for (const [index, id] of ["fen", "oak"].entries()) {
    assert.equal(await articles.nth(index).getByRole("heading", { level: 2 }).count(), 1);
    assert.equal(await articles.nth(index).getByRole("link").getAttribute("href"), "#" + id);
  }
}
