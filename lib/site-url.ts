import { headers } from 'next/headers';

/**
 * Resolves the canonical public base URL for the app:
 * 1. NEXT_PUBLIC_SITE_URL env var (if set and non-empty)
 * 2. Request headers (x-forwarded-proto + host)
 * 3. Optional Request object origin
 * 4. Fallback https://indexer.ratishjha.com
 */
const DEFAULT_SITE_URL = 'https://indexer.ratishjha.com';

export function getSiteUrlFromRequest(request?: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;

  if (request) {
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const proto = request.headers.get('x-forwarded-proto') || 'https';
    if (host) {
      const scheme = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : proto;
      return `${scheme}://${host}`;
    }
    try {
      return new URL(request.url).origin;
    } catch {
      // ignore
    }
  }

  return DEFAULT_SITE_URL;
}

/**
 * Server-component / route-handler helper using next/headers.
 */
export async function getDynamicSiteUrl(): Promise<string> {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;

  try {
    const hdrs = await headers();
    const host = hdrs.get('x-forwarded-host') || hdrs.get('host');
    const proto = hdrs.get('x-forwarded-proto') || 'https';
    if (host) {
      const scheme = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : proto;
      return `${scheme}://${host}`;
    }
  } catch {
    // headers() not available outside request context
  }

  return DEFAULT_SITE_URL;
}
