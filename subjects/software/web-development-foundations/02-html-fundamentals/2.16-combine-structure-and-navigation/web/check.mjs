export default async function check(page, assert) {
  const article = page.getByRole("article");
  assert.equal(await article.getByRole("heading", { level: 2 }).count(), 1, "Give the project an article with its own h2.");
  assert.equal(await article.locator("p").count(), 1);
  const namedLinks = article.getByRole("link", {
    name: /^(?!(?:click here|here|link|more|read more)[.!]?$).*\S/i,
  });
  const index = await namedLinks.evaluateAll(links => {
    const indexPath = new URL("index.html", location.href).pathname;
    return links.findIndex(link => {
      const destination = new URL(link.href, location.href);
      return destination.origin === location.origin && destination.hash === "#method" &&
        [location.pathname, indexPath].includes(destination.pathname);
    });
  });
  assert.ok(index >= 0, "Give the link to the method section a name that explains its destination.");
  await namedLinks.nth(index).press("Enter");
  assert.ok(await page.locator("#method:target").isVisible(), "Check the destination after following the link.");
}
