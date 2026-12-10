import { createHmac, timingSafeEqual } from 'node:crypto';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Authenticates a purchase notification. Two accepted forms, both checked in constant time:
 *   x-playbook-signature: hex HMAC-SHA256 of the raw body, keyed with the shared secret (for signing senders)
 *   Authorization: Bearer <secret>                                                        (for Zapier-style senders that can't sign)
 */
export function verifyWebhook(rawBody: string, headers: Headers, secret: string | undefined): boolean {
  if (!secret) return false;
  const sig = headers.get('x-playbook-signature')?.trim().toLowerCase().replace(/^sha256=/, '');
  if (sig) return safeEqual(sig, createHmac('sha256', secret).update(rawBody).digest('hex'));
  const bearer = headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  return !!bearer && safeEqual(bearer, secret);
}
