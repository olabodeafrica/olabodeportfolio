import type { SupabaseClient } from '@supabase/supabase-js';
import { SITE } from '@/lib/site';
import { mailerConfigured, sendMail } from './mailer';
import { maskEmail } from './stamp';
import type { SelarSale } from './selar';

/** Append to the sync log. Never throws: logging must not break a sale (or work before the migration is run). */
export async function logSync(db: SupabaseClient, source: 'webhook' | 'csv', status: 'ok' | 'ignored' | 'failed', detail: string) {
  try {
    await db.from('pb_sync_log').insert({ source, status, detail: detail.slice(0, 500) });
  } catch { /* table missing or database down */ }
}

/** The buyer's one-tap sign-in link (works in any browser), plus a plain fallback if it has expired. */
async function activationLinks(db: SupabaseClient, email: string) {
  const fallback = `${SITE.url}/2027/register?email=${encodeURIComponent(email)}`;
  try {
    const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
    const token = data?.properties?.hashed_token;
    if (error || !token) return { oneTap: fallback, fallback };
    return { oneTap: `${SITE.url}/2027/auth/callback?token_hash=${encodeURIComponent(token)}&type=email&next=/2027/onboarding`, fallback };
  } catch {
    return { oneTap: fallback, fallback };
  }
}

export async function sendActivationEmail(db: SupabaseClient, sale: Pick<SelarSale, 'email' | 'name'>) {
  const { oneTap, fallback } = await activationLinks(db, sale.email);
  const first = sale.name?.split(/\s+/)[0] ?? '';
  const hi = first ? `Hi ${first},` : 'Hi,';
  await sendMail({
    to: sale.email,
    subject: 'Activate your 2027 dashboard',
    text: `${hi}\n\nThank you for getting The 2027 Life Playbook. Your dashboard is ready.\n\nOpen it (one tap, no password): ${oneTap}\n\nIf that link has expired, request a fresh one here: ${fallback}\n\nOlabode`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#141413;line-height:1.55">
<h2 style="font-weight:600">Your 2027 dashboard is ready</h2>
<p>${hi}</p>
<p>Thank you for getting <strong>The 2027 Life Playbook</strong>. One tap signs you in, and you can set up your Big 3 in a couple of minutes.</p>
<p><a href="${oneTap}" style="display:inline-block;padding:12px 22px;background:#141413;color:#faf9f5;text-decoration:none;border-radius:8px;font-weight:600">Open my dashboard</a></p>
<p style="color:#5e5d59;font-size:14px">Link expired? <a href="${fallback}">Get a fresh one</a>. Use the email this message came to.</p>
<p>Olabode</p></div>`,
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
