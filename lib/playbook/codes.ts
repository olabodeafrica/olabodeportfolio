import { createHmac, randomInt } from 'node:crypto';

// Activation codes look like PLAY-7K2F-9QX4. No 0/O/1/I/L so they survive being read off a screen.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const GROUP = 4;

export function generateCode(): string {
  const group = () => Array.from({ length: GROUP }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `PLAY-${group()}-${group()}`;
}

/** Forgiving input: case, spaces, missing or odd dashes all normalise to PLAY-XXXX-XXXX. Returns null if malformed. */
export function normalizeCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = raw.startsWith('PLAY') ? raw.slice(4) : raw;
  if (body.length !== GROUP * 2) return null;
  if ([...body].some(c => !ALPHABET.includes(c))) return null;
  return `PLAY-${body.slice(0, GROUP)}-${body.slice(GROUP)}`;
}

/** Keyed hash stored in pb_activation_codes. The plaintext code is shown once at creation and never saved. */
export function hashCode(normalized: string): string {
  const pepper = process.env.PLAYBOOK_CODE_PEPPER || process.env.SUPABASE_SERVICE_ROLE_KEY || 'playbook-dev';
  return createHmac('sha256', pepper).update(normalized).digest('hex');
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(input: unknown): string | null {
  const e = String(input ?? '').trim().toLowerCase().slice(0, 254);
  return EMAIL_RE.test(e) ? e : null;
}
