export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => document.querySelector("main h1")?.textContent === "Survey" && document.querySelector("aside h2")?.textContent === "Equipment note");
  assert.ok(meetsObjective, "Identify what someone came to read and what adds secondary context.");
}
