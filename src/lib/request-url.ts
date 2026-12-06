/**
 * The URL the client asked for.
 *
 * A self-hosted Next.js server builds `request.url` from the address it is
 * bound to (`http://127.0.0.1:3000/...`), not from the public host. Anything
 * that reads the hostname or origin from `request.url` is therefore wrong
 * behind a reverse proxy: host-based product routing never matches, a
 * same-origin check rejects every browser request, and an absolute redirect
 * points at the bind address. Read them from here instead.
 *
 * The host comes from `X-Forwarded-Host`, then `Host`. That is safe only
 * because the proxy is the single way in and serves named sites: it never
 * forwards a host it was not configured for. Path and query always come from
 * `request.url`.
 *
 * A deployed server also sets MD3_PUBLIC_HOSTS (comma-separated hostnames).
 * With it set, a host that is not on the list is never reported: the result
 * names `unlisted-host.invalid`, which is no product's host and not loopback.
 * A forged `Host: localhost` then cannot switch on a developer-only feature,
 * whatever reaches the server. Unset, as on a developer machine, any host the
 * headers name is reported.
 */

const BARE_HOST = /^(?:\[[0-9a-f:.]+\]|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::\d{1,5})?$/i;
const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

type HostEnv = Record<string, string | undefined>;

function pinnedHosts(env: HostEnv): Set<string> | null {
  const hosts = (env.MD3_PUBLIC_HOSTS ?? '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean);
  return hosts.length ? new Set(hosts) : null;
}

function firstValue(value: string | null): string {
  return (value ?? '').split(',')[0]?.trim() ?? '';
}

export function publicRequestUrl(request: Pick<Request, 'url' | 'headers'>, env: HostEnv = process.env): URL {
  const resolved = headerRequestUrl(request);
  const pinned = pinnedHosts(env);
  if (!pinned) return resolved;
  // A listed public host is only ever served over TLS, so its links are https
  // whatever the proxy says (constraint pattern public_origin_auth).
  if (pinned.has(resolved.hostname.toLowerCase())) {
    return new URL(`https://${resolved.hostname.toLowerCase()}${resolved.pathname}${resolved.search}`);
  }
  return new URL(`https://unlisted-host.invalid${resolved.pathname}${resolved.search}`);
}

function headerRequestUrl(request: Pick<Request, 'url' | 'headers'>): URL {
  const url = new URL(request.url);
  const host = [request.headers.get('x-forwarded-host'), request.headers.get('host')]
    .map(firstValue)
    .find((candidate) => BARE_HOST.test(candidate));
  if (!host) return url;

  const proto = firstValue(request.headers.get('x-forwarded-proto')).toLowerCase();
  const scheme = proto === 'https' || proto === 'http' ? proto : url.protocol.replace(/:$/, '');
  // `host` assignment is ignored when the scheme is not special, so rebuild.
  return new URL(`${scheme}://${host}${url.pathname}${url.search}`);
}

/** The public hostname, lower-cased, without a port. */
export function publicRequestHostname(request: Pick<Request, 'url' | 'headers'>, env: HostEnv = process.env): string {
  return publicRequestUrl(request, env).hostname.toLowerCase();
}

/**
 * True only on a developer machine: both the address the server is bound to
 * and the host the client used are loopback. In production the first is
 * loopback and the second is the public site, so this is false; a forged
 * `Host: localhost` cannot make it true on a publicly bound server either.
 */
export function isLoopbackRequest(request: Pick<Request, 'url' | 'headers'>, env: HostEnv = process.env): boolean {
  const bound = new URL(request.url).hostname.toLowerCase();
  return LOOPBACK_HOSTNAMES.has(bound) && LOOPBACK_HOSTNAMES.has(publicRequestHostname(request, env));
}
