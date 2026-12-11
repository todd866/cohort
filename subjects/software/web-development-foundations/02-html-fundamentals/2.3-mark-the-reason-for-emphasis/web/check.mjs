export default async function check(page, assert) {
  const paragraphs = page.locator("#work p");
  assert.equal(await paragraphs.count(), 2, "Separate the two parts of the notice into paragraphs.");
  const important = await paragraphs.nth(0).locator("strong").allInnerTexts();
  const stressed = await paragraphs.nth(1).locator("em").allInnerTexts();
  const meetsObjective = important.some(text => text.trim() === "Closed") &&
    stressed.some(text => text.trim() === "Tuesday");
  assert.ok(meetsObjective, "Decide what is important and what would change the sentence's stress if spoken aloud.");
}
