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

// ---------------------------------------------------------------------------------------------------------------
// Selar's webhook delivery (undocumented publicly): it shows a "whsec_…" signing secret, so it most likely signs
// requests. Try the common schemes: Standard Webhooks (`webhook-signature: v1,<base64>` over "id.timestamp.body"),
// Stripe-style (`t=…,v1=<hex>` over "timestamp.body"), and a plain HMAC of the body (hex or base64, sha256/sha512).
// Every scheme needs the secret, so trying several never weakens anything. Timestamped schemes reject replays.
// ---------------------------------------------------------------------------------------------------------------

const ID_HEADERS = ['webhook-id', 'svix-id', 'x-webhook-id', 'x-selar-id', 'x-selar-event-id', 'x-event-id'];
const TS_HEADERS = ['webhook-timestamp', 'svix-timestamp', 'x-webhook-timestamp', 'x-selar-timestamp', 'x-timestamp', 'timestamp'];
const SIG_HEADER = /sig|hmac/i;
const TOLERANCE_MS = 15 * 60 * 1000;

function keysFor(secret: string): Buffer[] {
  const keys = [Buffer.from(secret)];
  const raw = secret.replace(/^whsec_/, '');
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(raw)) {
    const decoded = Buffer.from(raw, 'base64');
    if (decoded.length >= 8) keys.push(decoded);
  }
  return keys;
}

function sigTokens(value: string): string[] {
  return value.split(/[\s,;]+/).map(p => p.replace(/^(v\d+|sha256|sha512|hmac|signature)[=:]/i, '')).filter(p => p && !/^t=/.test(p));
}

export type DeliveryAuth = { ok: boolean; via?: 'url' | 'bearer' | 'signature'; hint?: string };

/** Authenticate a sale notification from any of the supported sources. `secrets` are the configured shared secrets. */
export function authenticateDelivery(rawBody: string, headers: Headers, urlSecret: string | null, secrets: string[]): DeliveryAuth {
  const valid = secrets.filter(Boolean);
  if (!valid.length) return { ok: false, hint: 'no secret configured on the server' };

  if (urlSecret && valid.some(s => safeEqual(urlSecret, s))) return { ok: true, via: 'url' };
  const bearer = headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (bearer && valid.some(s => safeEqual(bearer, s))) return { ok: true, via: 'bearer' };

  const id = ID_HEADERS.map(h => headers.get(h)).find(Boolean) ?? '';
  const tsRaw = TS_HEADERS.map(h => headers.get(h)).find(Boolean) ?? '';
  let staleTimestamp = false;
  if (tsRaw && /^\d+$/.test(tsRaw)) {
    const ms = tsRaw.length >= 13 ? Number(tsRaw) : Number(tsRaw) * 1000;
    if (Math.abs(Date.now() - ms) > TOLERANCE_MS) staleTimestamp = true;
  }

  const tokens: string[] = [];
  headers.forEach((value, name) => { if (SIG_HEADER.test(name) || name === 'webhook-signature') tokens.push(...sigTokens(value)); });
  if (tokens.length && !staleTimestamp) {
    const payloads = [rawBody, ...(tsRaw ? [`${tsRaw}.${rawBody}`] : []), ...(id && tsRaw ? [`${id}.${tsRaw}.${rawBody}`] : [])];
    for (const secret of valid) {
      for (const key of keysFor(secret)) {
        for (const payload of payloads) {
          for (const algo of ['sha256', 'sha512'] as const) {
            const mac = createHmac(algo, key).update(payload);
            const buf = mac.digest();
            const expected = [buf.toString('hex'), buf.toString('base64'), buf.toString('base64url')];
            if (tokens.some(t => expected.some(e => safeEqual(t, e) || safeEqual(t.toLowerCase(), e)))) return { ok: true, via: 'signature' };
          }
        }
      }
    }
  }

  const names = [...headers.keys()].filter(n => /sig|hmac|webhook|svix|selar|secret|timestamp|event|auth/i.test(n));
  return {
    ok: false,
    hint: `urlSecret ${urlSecret ? 'present but wrong' : 'absent'}; ${tokens.length ? 'signature header(s) present but no scheme matched' : 'no signature header'}${staleTimestamp ? '; timestamp stale' : ''}; relevant headers: ${names.join(', ') || 'none'}`,
  };
}
