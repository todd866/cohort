export default async function check(page, assert) {
  const meetsObjective = await page.evaluate(() => Array.from(document.querySelectorAll("td"), cell => getComputedStyle(cell).textAlign === "right").join() === "false,true,false,true");
  assert.ok(meetsObjective, "Choose the cells by role or column rather than by the literal numbers they contain.");
}
