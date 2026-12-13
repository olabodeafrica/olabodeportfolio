import type { SupabaseClient } from '@supabase/supabase-js';
import { SITE } from '@/lib/site';
import { mailerConfigured } from './mailer';
import { sendSignInEmail } from './signin';
import { maskEmail } from './stamp';
import type { SelarSale } from './selar';

/** Append to the sync log. Never throws: logging must not break a sale (or work before the migration is run). */
export async function logSync(db: SupabaseClient, source: 'webhook' | 'csv', status: 'ok' | 'ignored' | 'failed', detail: string) {
  try {
    await db.from('pb_sync_log').insert({ source, status, detail: detail.slice(0, 500) });
  } catch { /* table missing or database down */ }
}

/** "Activate your 2027 dashboard": our own email, link valid for 3 days (buyers often open it hours later). */
export async function sendActivationEmail(db: SupabaseClient, sale: Pick<SelarSale, 'email' | 'name'>) {
  await sendSignInEmail(db, {
    email: sale.email, origin: SITE.url, next: '/2027/onboarding', ttlMs: 3 * 86_400_000, withCode: false, name: sale.name,
    subject: 'Activate your 2027 dashboard',
    heading: 'Your 2027 dashboard is ready',
    intro: 'Thank you for getting The 2027 Life Playbook. One tap signs you in, and you can download your personal copy and set up your Big 3 in a couple of minutes.',
    button: 'Open my dashboard',
  });
}

const isMissingColumn = (m?: string) => !!m && /column|schema cache/i.test(m);

/**
 * Record one sale. A first-time buyer gets the activation email; a repeat notification for the same email
 * only fills in missing details, so Selar or Zapier retrying never sends a second email.
 */
export async function recordSale(db: SupabaseClient, sale: SelarSale): Promise<{ created: boolean; emailed: boolean; emailError?: string }> {
  const { data: existing } = await db.from('pb_purchases').select('id, order_id, name').eq('email', sale.email).maybeSingle();
  const row = {
    email: sale.email,
    name: sale.name,
    order_id: sale.orderId,
    product: sale.product,
    amount: sale.amount,
    currency: sale.currency,
    purchased_at: sale.purchasedAt ?? new Date().toISOString(),
    source: 'webhook' as const,
  };
  const write = (r: Record<string, unknown>) =>
    existing
      ? db.from('pb_purchases').update({ name: existing.name ?? r.name, order_id: existing.order_id ?? r.order_id, ...(('product' in r) ? { product: r.product, amount: r.amount, currency: r.currency } : {}) }).eq('id', existing.id)
      : db.from('pb_purchases').insert(r);
  let { error } = await write(row);
  if (error && isMissingColumn(error.message)) {
    // The delivery migration has not been run yet: keep taking sales without the extra columns.
    const { product: _p, amount: _a, currency: _c, ...basic } = row;
    ({ error } = await write(basic));
  }
  if (error) throw new Error(error.message);

  if (existing) return { created: false, emailed: false };
  if (!mailerConfigured()) return { created: true, emailed: false, emailError: 'SMTP not configured' };
  try {
    await sendActivationEmail(db, sale);
    return { created: true, emailed: true };
  } catch (err) {
    return { created: true, emailed: false, emailError: err instanceof Error ? err.message : 'send failed' };
  }
}

export const describeSale = (s: SelarSale) => `${maskEmail(s.email)}${s.orderId ? ` · order ${s.orderId}` : ''}${s.product ? ` · ${s.product}` : ''}`;
