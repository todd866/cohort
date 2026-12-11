export default async function check(page, assert) {
  await page.addInitScript(() => {
    document.addEventListener("animationstart", event => {
      const marker = event.target;
      if (!marker.matches(".active")) return;
      const started = marker.getAnimations().some(animation =>
        animation instanceof CSSAnimation && animation.animationName === event.animationName &&
        animation.playState === "running" && animation.effect.getTiming().duration > 0);
      if (started) marker.dataset.markerAnimationStarted = "true";
    });
  });
  const marker = page.locator(".active");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  assert.ok(await marker.isVisible(), "Keep the Active marker visible in ordinary mode.");
  const started = await page.locator(".active[data-marker-animation-started=true]")
    .waitFor({ state: "attached", timeout: 2000 }).then(() => true, () => false);
  assert.ok(started, "Start a CSS animation on the marker with matching @keyframes in ordinary mode.");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  assert.ok(await marker.isVisible(), "Keep the Active marker visible under reduced motion.");
  const moving = await marker.evaluate(node => node.dataset.markerAnimationStarted === "true" ||
    node.getAnimations().some(animation => animation.playState === "running" &&
      animation.playbackRate !== 0 && animation.effect.getComputedTiming().activeDuration > 0));
  assert.equal(moving, false, "Keep the marker still under reduced motion.");
}
