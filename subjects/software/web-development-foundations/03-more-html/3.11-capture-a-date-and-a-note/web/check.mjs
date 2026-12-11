export default async function check(page, assert) {
  const date = page.getByLabel("Service date");
  assert.equal(await date.getAttribute("type"), "date", "Use a date-specific control for the service date.");
  await date.fill("2030-06-12");
  const notes = page.getByLabel("Notes");
  assert.equal(await notes.evaluate(node => node.tagName), "TEXTAREA");
  await notes.fill("Gate\nLatch");
  await Promise.all([page.waitForNavigation(), page.getByRole("button", { name: "Record" }).click()]);
  const data = new URL(page.url()).searchParams;
  assert.equal(data.get("date"), "2030-06-12");
  assert.equal(data.get("notes")?.replaceAll("\r", ""), "Gate\nLatch");
}
