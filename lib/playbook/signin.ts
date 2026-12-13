import type { SupabaseClient, User } from '@supabase/supabase-js';
import { isAdmin } from '@/lib/admin-auth';
import { mailerConfigured, sendMail } from './mailer';
import { activatePurchase, ensureProfile } from './access';
import { signTicket } from './ticket';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export type SignInEmail = {
  email: string;
  origin: string;
  next: string;
  /** How long the emailed link stays valid. Sign-in: 30 minutes. First activation after a sale: 3 days. */
  ttlMs: number;
  subject: string;
  heading: string;
  intro: string;
  button: string;
  name?: string | null;
  /** New-user details, stored only if this email creates the account. */
  data?: Record<string, unknown>;
  /** Include the emailed code (valid for about an hour) as well as the link. */
  withCode: boolean;
};

/**
 * Sends our own sign-in email: a button to a confirm page, and optionally a code to type on the original
 * page. Independent of Supabase's email templates, works in any browser, and the link is not used up by scanners.
 * Returns false if no mailer is configured (the caller can then fall back to Supabase's own email).
 */
export async function sendSignInEmail(db: SupabaseClient, o: SignInEmail): Promise<boolean> {
  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email: o.email, ...(o.data ? { options: { data: o.data } } : {}) });
  if (error || !data?.properties) throw new Error(error?.message ?? 'Could not create a sign-in');
  const code = data.properties.email_otp;
  const link = `${o.origin}/2027/auth/confirm?t=${encodeURIComponent(signTicket({ e: o.email, x: Date.now() + o.ttlMs, n: o.next }))}`;
  const days = o.ttlMs >= 86_400_000 ? `${Math.round(o.ttlMs / 86_400_000)} days` : `${Math.round(o.ttlMs / 60_000)} minutes`;
  const hi = o.name?.trim() ? `Hi ${esc(o.name.trim().split(/\s+/)[0])},` : 'Hi,';

  const text = [
    o.name?.trim() ? `Hi ${o.name.trim().split(/\s+/)[0]},` : 'Hi,', '', o.intro, '',
    `${o.button}: ${link}`, `(This link works for ${days}.)`,
    ...(o.withCode && code ? ['', `Or type this code on the page you were on: ${code} (valid for about an hour).`] : []),
    '', 'If you did not ask for this, you can ignore this email.', '', 'Olabode',
  ].join('\n');
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;color:#141413;line-height:1.55">
<h2 style="font-weight:600;margin:0 0 12px">${esc(o.heading)}</h2>
<p>${hi}</p>
<p>${esc(o.intro)}</p>
<p style="margin:22px 0"><a href="${link}" style="display:inline-block;padding:14px 26px;background:#141413;color:#faf9f5;text-decoration:none;border-radius:8px;font-weight:600">${esc(o.button)}</a></p>
${o.withCode && code ? `<p style="margin:18px 0 6px">Prefer to type it? Enter this code on the page you were on:</p>
<p style="font-size:26px;letter-spacing:4px;font-weight:700;margin:0 0 6px">${esc(String(code))}</p>
<p style="color:#5e5d59;font-size:13px;margin:0 0 14px">The code works for about an hour.</p>` : ''}
<p style="color:#5e5d59;font-size:13px">The button works for ${days}. If you did not ask for this, you can ignore this email.</p>
<p>Olabode</p></div>`;

  // Development only: PLAYBOOK_DEV_EMAIL_LOG=1 prints the email to the server console instead of sending it.
  const dev = process.env.NODE_ENV !== 'production';
  if (dev && (process.env.PLAYBOOK_DEV_EMAIL_LOG === '1' || !mailerConfigured())) {
    console.log(`[playbook dev] sign-in email to ${o.email}\n  link: ${link}\n  code: ${code}`);
    return true;
  }
  if (!mailerConfigured()) return false;
  await sendMail({ to: o.email, subject: o.subject, text, html });
  return true;
}

/**
 * After a session exists: confirm the person is a buyer (or the admin), create their profile, and say where to go.
 * A verified email with no purchase gets no lingering session.
 */
export async function finishSignIn(sb: SupabaseClient, next: string, user?: User | null): Promise<string> {
  const u = user ?? (await sb.auth.getUser()).data.user;
  if (!u) return '/2027/login?error=1';
  if (!(await activatePurchase(u))) {
    await sb.auth.signOut();
    return `/2027/waitlist?email=${encodeURIComponent(u.email ?? '')}`;
  }
  await ensureProfile(u);
  const admin: boolean = isAdmin(u);
  return admin && next === '/2027/onboarding' ? '/2027/admin' : next;
}
