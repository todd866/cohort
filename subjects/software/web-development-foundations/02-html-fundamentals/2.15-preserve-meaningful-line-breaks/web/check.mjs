export default async function check(page, assert) {
  const address = page.locator("address");
  assert.equal(await address.locator("br").count(), 2, "Keep two intentional breaks inside one address.");
  assert.deepEqual((await address.innerText()).split("\n").map(s => s.trim()), ["River Lab", "Box 14", "South Gate"]);
}
