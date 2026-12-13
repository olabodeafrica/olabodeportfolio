import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * A signed, expiring "ticket" carried in an emailed sign-in link. It proves the link was issued by us for that
 * address; nothing is consumed until the person taps the button on the confirm page, so email scanners that
 * pre-open links cannot use it up. Signed with a key derived from a server secret, never the secret itself.
 */
export type Ticket = { e: string; x: number; n: string }; // email, expires-at (ms), where to go next

const secret = () => process.env.PLAYBOOK_CODE_PEPPER || process.env.PLAYBOOK_STAMP_SECRET || '';
const key = (s: string) => createHmac('sha256', s).update('pb-signin-ticket-v1').digest();
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function signTicket(t: Ticket, s = secret()): string {
  if (!s) throw new Error('No ticket secret configured');
  const body = b64(JSON.stringify(t));
  return `${body}.${b64(createHmac('sha256', key(s)).update(body).digest())}`;
}

export function verifyTicket(token: string | null | undefined, s = secret(), now = Date.now()): Ticket | null {
  if (!token || !s) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', key(s)).update(body).digest();
  let given: Buffer;
  try { given = Buffer.from(sig, 'base64url'); } catch { return null; }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const t = JSON.parse(Buffer.from(body, 'base64url').toString()) as Ticket;
    return typeof t.e === 'string' && typeof t.x === 'number' && typeof t.n === 'string' && t.x > now ? t : null;
  } catch { return null; }
}
