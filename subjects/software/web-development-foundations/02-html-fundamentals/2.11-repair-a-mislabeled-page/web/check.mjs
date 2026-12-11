export default async function check(page, assert) {
  assert.equal(await page.title(), "Lantern workshop", "Save the workshop name in the page title.");
  assert.equal(await page.getByRole("heading", { level: 1, name: "Lantern workshop", exact: true }).count(), 1);
  const schedules = await page.locator("#work p").allInnerTexts();
  assert.ok(schedules.some(text => text.trim() === "First session at noon."), "Preserve the noon schedule in its own paragraph.");
}
