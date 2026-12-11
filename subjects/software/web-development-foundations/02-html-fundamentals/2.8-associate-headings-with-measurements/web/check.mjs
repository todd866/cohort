export default async function check(page, assert) {
  const headerTexts = await page.getByRole("columnheader").allInnerTexts();
  const headers = headerTexts.map(text => text.trim().replace(/\s+/g, " "));
  assert.deepEqual(headers, ["Route", "Minutes"], "Identify both columns with table headers.");
  const texts = await page.locator("table tr:has(td)").evaluateAll(rows => rows.map(row =>
    Array.from(row.cells, cell => cell.innerText.trim())));
  assert.deepEqual(texts, [["North loop", "12"], ["River path", "18"]], "Check both route names and their minute values.");
  assert.ok((await page.locator("caption").textContent({ timeout: 1800 }))?.trim());
}
