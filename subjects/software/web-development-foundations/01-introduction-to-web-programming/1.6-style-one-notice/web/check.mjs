export default async function check(page, assert) {
  const border = await page.evaluate(() => {
    const delayed = getComputedStyle(document.querySelector(".delayed"));
    const ordinary = getComputedStyle(document.querySelector(".ordinary"));
    // Read the alpha channel after the browser resolves any valid CSS color notation.
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context.fillStyle = delayed.borderLeftColor;
    context.fillRect(0, 0, 1, 1);
    return { style: delayed.borderLeftStyle, width: Number.parseFloat(delayed.borderLeftWidth),
      alpha: context.getImageData(0, 0, 1, 1).data[3], ordinaryWidth: Number.parseFloat(ordinary.borderLeftWidth) };
  });
  assert.equal(border.style, "solid", "Inspect the delayed notice's left border style.");
  assert.ok(border.width >= 4, "Check the width on the delayed notice.");
  assert.ok(border.alpha > 0, "Use a visible color on its left border.");
  assert.equal(border.ordinaryWidth, 0, "Limit the border rule to the delayed notice.");
}
