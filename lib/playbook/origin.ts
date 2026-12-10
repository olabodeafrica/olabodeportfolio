import { headers } from 'next/headers';
import { SITE } from '@/lib/site';

/** Public origin of the current request (for email redirect links); falls back to the canonical site URL. */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!host) return SITE.url;
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/** Same-site /2027 paths only, so a link can never bounce someone to another website. */
export function safeNext(raw: string | null | undefined, fallback = '/2027/dashboard'): string {
  if (!raw || !raw.startsWith('/2027') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  return raw;
}
