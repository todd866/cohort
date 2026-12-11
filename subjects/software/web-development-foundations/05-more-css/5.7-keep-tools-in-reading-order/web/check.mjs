export default async function check(page, assert) {
  assert.equal(await page.locator(".tools").evaluate(n => getComputedStyle(n).display), "flex", "Use a flex row on the navigation group.");
  const positions = [];
  await page.getByRole("link", { name: "Load" }).focus();
  for (const name of ["Load", "Inspect", "Save"]) {
    const focused = page.locator(":focus");
    assert.equal(await focused.innerText(), name);
    const box = await focused.boundingBox();
    assert.ok(box, "Keep each focused tool visible.");
    positions.push(box);
    await page.keyboard.press("Tab");
  }
  assert.ok(positions.every((p, i) => p.y === positions[0].y && (!i || p.x > positions[i-1].x)));
}
