export default async function check(page, assert) {
  const heading = page.locator("#work > h1");
  const note = page.locator("#work > h1 ~ p");
  assert.equal(await heading.count(), 1, "Give the first line a level-one heading.");
  assert.equal(await heading.innerText(), "East entrance", "Keep the full heading text.");
  assert.equal(await note.count(), 1, "Keep the service note in a paragraph below the heading.");
  assert.equal(await note.innerText(), "Open from dawn to noon.", "Keep the full service note.");
}
