import { NextRequest } from 'next/server';
import { publicRequestUrl } from './request-url';

type HostEnv = Record<string, string | undefined>;

/**
 * Auth.js builds every link it makes (magic-link callbacks, sign-in and
 * sign-out redirects, error pages) from `request.url`. On the self-hosted
 * server that is the bind address, so behind the proxy each link named
 * `localhost:3000` and the verification-email guard refused to send it
 * (`.claude/rules/self-hosted-request-url.md`). Hand Auth.js the request as
 * the browser addressed it: public host and scheme, same method, headers,
 * body, path and query.
 */
export function withPublicAuthOrigin(request: NextRequest, env: HostEnv = process.env): NextRequest {
  // Without MD3_PUBLIC_HOSTS this is a developer machine: leave the request alone.
  if (!(env.MD3_PUBLIC_HOSTS ?? '').trim()) return request;
  const publicUrl = publicRequestUrl(request, env);
  if (publicUrl.href === request.url) return request;
  return new NextRequest(publicUrl, request);
}
