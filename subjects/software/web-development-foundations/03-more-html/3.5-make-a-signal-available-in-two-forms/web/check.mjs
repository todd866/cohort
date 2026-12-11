export default async function check(page, assert) {
  const audio = page.locator("audio");
  assert.equal(await audio.count(), 1, "Add a native audio control for the supplied file.");
  assert.ok(await audio.evaluate(node => node.controls && !node.autoplay && node.currentSrc.endsWith("/signal.wav")));
  assert.equal(await page.getByRole("heading", { name: "Signal description" }).count(), 1);
  assert.ok(await page.locator("#work p").evaluateAll(items => items.some(p => p.textContent.trim().length > 15 && !p.textContent.includes("signal.wav"))), "Describe the sound in visible text; review its accuracy by ear.");
}
