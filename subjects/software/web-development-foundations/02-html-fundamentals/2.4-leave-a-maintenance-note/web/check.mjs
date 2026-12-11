export default async function check(page, assert) {
  const observation = await page.evaluate(() => {
    const work = document.querySelector("#work");
    const comments = document.createTreeWalker(work, NodeFilter.SHOW_COMMENT);
    let hasNote = false;
    while (comments.nextNode()) hasNote ||= /archive/i.test(comments.currentNode.data);
    return hasNote && !/archive/i.test(work.innerText);
  });
  assert.ok(observation, "Keep the maintenance note in a comment and outside the visible text.");
}
