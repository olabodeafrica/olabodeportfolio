import { createHmac } from 'node:crypto';
import { headers } from 'next/headers';
import { pbAdminClient } from './db';

function keyHash(raw: string): string {
  const secret = process.env.COMMENT_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'playbook';
  return createHmac('sha256', secret).update(raw.toLowerCase()).digest('hex').slice(0, 32);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}

/**
 * Sliding-window limiter backed by pb_rate_events (raw IPs/emails are never stored, only a keyed hash).
 * Returns true if the attempt is allowed and records it; false if the limit is already reached.
 * Fails open if the database is unreachable, so an outage cannot lock buyers out.
 */
export async function allow(action: string, key: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const db = pbAdminClient();
    const hash = keyHash(key);
    const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
    const { count, error } = await db.from('pb_rate_events').select('id', { count: 'exact', head: true })
      .eq('action', action).eq('key_hash', hash).gte('created_at', since);
    if (error) throw error;
    if ((count ?? 0) >= max) return false;
    await db.from('pb_rate_events').insert({ action, key_hash: hash });
    return true;
  } catch (err) {
    console.error('[playbook] rate limit check failed', err);
    return true;
  }
}

export const HOUR = 3600;
