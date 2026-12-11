export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => document.title.includes("Field log") && !!document.querySelector("#work main h1") && !!document.querySelector("#work main p"));
  assert.ok(meetsObjective, "Compare the head in the source with the content that actually appears on the page.");
}
