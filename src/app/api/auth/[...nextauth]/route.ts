import type { NextRequest } from 'next/server';
import { handlers } from '@/lib/auth';
import { withPublicAuthOrigin } from '@/lib/auth-request-origin';

// Behind the proxy `request.url` is the bind address; Auth.js builds every
// link from it, so give it the public origin (see auth-request-origin.ts).
export function GET(request: NextRequest) {
  return handlers.GET(withPublicAuthOrigin(request));
}

export function POST(request: NextRequest) {
  return handlers.POST(withPublicAuthOrigin(request));
}
