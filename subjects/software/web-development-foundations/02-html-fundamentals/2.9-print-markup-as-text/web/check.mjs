export default async function check(page, assert) {
  const sample = page.locator("code");
  assert.equal(await sample.innerText(), "<gate> & <rail>", "Compare the rendered text character by character.");
  assert.equal(await sample.locator("*").count(), 0);
}
