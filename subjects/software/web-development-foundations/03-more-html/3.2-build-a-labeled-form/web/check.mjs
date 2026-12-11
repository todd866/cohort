export default async function check(page, assert) {
  const field = page.getByRole("textbox", { name: "Station", exact: true });
  assert.equal(await field.count(), 1, "Associate the visible Station label with its text field.");
  assert.ok(await field.evaluate(input => Array.from(input.labels).some(label => label.checkVisibility()) && input.required && !input.checkValidity()), "Associate a visible label and test the empty required field.");
  const save = page.getByRole("button", { name: "Save", exact: true });
  const original = page.url();
  await field.evaluate(node => node.addEventListener("invalid", () => {
    node.dataset.emptySubmissionRejected = "yes";
  }, { once: true }));
  await save.click();
  assert.equal(page.url(), original, "An empty submission should stay on this form.");
  assert.equal(await field.getAttribute("data-empty-submission-rejected"), "yes", "Keep native validation enabled on empty submission.");
  await page.goto(original);
  await page.keyboard.press("Tab");
  assert.ok(await field.evaluate(node => node === document.activeElement), "Make the field the first keyboard stop.");
  await page.keyboard.type("North");
  await page.keyboard.press("Tab");
  assert.ok(await save.evaluate(node => node === document.activeElement), "Place the named submit control after the field.");
  await Promise.all([page.waitForNavigation(), page.keyboard.press("Enter")]);
  assert.equal(new URL(page.url()).searchParams.get("station"), "North", "Check the form method and field name.");
}
