// NLM separates its medical tests from third-party drug monographs and
// encyclopedia entries. Only the test pages have been cleared here.
// https://medlineplus.gov/about/using/usingcontent/
export function requiresMedlinePlusRightsReview(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/\.+$/, '');
  if (host !== 'medlineplus.gov' && !host.endsWith('.medlineplus.gov')) return false;
  return host !== 'medlineplus.gov' || url.protocol !== 'https:' || url.port !== ''
    || url.username !== '' || url.password !== '' || url.search !== ''
    || !/^\/lab-tests\/[a-z0-9-]+\/$/.test(url.pathname);
}
