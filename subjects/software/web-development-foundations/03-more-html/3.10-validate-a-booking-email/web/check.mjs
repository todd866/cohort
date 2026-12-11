export default async function check(page, assert) {
  const email = page.getByRole("textbox", { name: "Email" });
  assert.equal(await email.count(), 1, "Add a visible Email label linked to the email field.");
  assert.equal(await email.getAttribute("type"), "email");
  for (const [value, valid] of [["", false], ["trail", false], ["guest@example.test", true]]) {
    await email.fill(value);
    assert.equal(await email.evaluate(input => input.checkValidity()), valid);
  }
  assert.equal(await page.getByRole("button", { name: "Book" }).count(), 1);
}
