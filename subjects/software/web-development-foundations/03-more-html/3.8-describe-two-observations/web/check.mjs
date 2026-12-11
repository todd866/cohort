export default async function check(page, assert) {
  const cards = page.locator("article");
  assert.equal(await cards.count(), 2, "Mark up both complete observations as articles.");
  for (const [position, place, date, reporter, animal] of [
    [0, "West path", "2030-05-10", "Ava", "frog"],
    [1, "East path", "2030-05-11", "Lee", "heron"],
  ]) {
    const card = cards.nth(position);
    assert.equal(await card.getByRole("heading", { level: 2, name: place }).count(), 1);
    assert.equal(await card.locator("time").getAttribute("datetime"), date);
    const report = (await card.locator("p").allInnerTexts()).join(" ").toLowerCase();
    assert.ok(report.includes(reporter.toLowerCase()) && report.includes(animal), "Keep the observer and wildlife sighting in the " + place + " report.");
  }
}
