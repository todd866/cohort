export default async function check(page, assert) {
  const article = page.getByRole("article");
  assert.equal(await article.getByRole("heading").count(), 1, "Give the dispatch an article heading.");
  assert.equal(await article.locator("p").count(), 1, "Describe the gauge reading in a paragraph.");
  const time = article.locator("time");
  assert.equal(await time.getAttribute("datetime"), "2030-04-03", "Use the date in the fixture.");
  const visible = (await time.innerText()).trim();
  const dateMatches = visible === "2030-04-03" ||
    Date.parse(visible + " 12:00 UTC") === Date.UTC(2030, 3, 3, 12);
  assert.ok(dateMatches, "Show the same complete date in visible text, using the English month name or ISO date.");
}
