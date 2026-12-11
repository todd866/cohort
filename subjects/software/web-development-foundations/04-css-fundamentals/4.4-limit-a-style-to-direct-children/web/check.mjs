export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => Array.from(document.querySelectorAll("#work p"), p => getComputedStyle(p).textDecorationLine.includes("underline")).join() === "true,false,false");
  assert.ok(meetsObjective, "Draw three boxes around the matching paragraphs and locate their immediate parents.");
}
