'use server';

import { redirect } from 'next/navigation';
import { pbAdminClient, pbConfigured, pbUserClient } from '@/lib/playbook/db';
import { hashCode, normalizeCode, normalizeEmail } from '@/lib/playbook/codes';
import { requestOrigin, safeNext } from '@/lib/playbook/origin';
import { HOUR, allow, clientIp } from '@/lib/playbook/rate-limit';
import { finishSignIn, sendSignInEmail } from '@/lib/playbook/signin';

export type FormState = { error?: string; sent?: boolean; email?: string; ok?: boolean; next?: string };

const TOO_MANY: FormState = { error: 'Too many attempts. Please wait a little while and try again.' };
const UNAVAILABLE: FormState = { error: 'This is unavailable right now. Please try again shortly.' };
const str = (v: FormDataEntryValue | null, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * Register: prove you are a buyer FIRST (purchase email or order code), then verify the email by magic link.
 * No account is created for someone who has not bought; they are sent to the waitlist instead.
 */
export async function registerAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!pbConfigured()) return UNAVAILABLE;
  if (str(form.get('website'), 100)) return { sent: true, email: '' }; // honeypot: pretend success

  const email = normalizeEmail(form.get('email'));
  if (!email) return { error: 'Please enter a valid email address.' };
  const name = str(form.get('name'), 80);
  if (!name) return { error: 'Please tell us your first name.', email };
  const consent = form.get('consent') === 'on';
  const rawCode = str(form.get('code'), 40);

  const ip = await clientIp();
  if (!(await allow('register_ip', ip, 10, HOUR)) || !(await allow('register_email', email, 5, HOUR))) return TOO_MANY;

  const db = pbAdminClient();
  let purchaseId: string | null = null;

  if (rawCode) {
    // Wrong guesses are limited per IP, so codes cannot be brute-forced.
    const code = normalizeCode(rawCode);
    const hit = code
      ? (await db.from('pb_activation_codes').select('purchase_id').eq('code_hash', hashCode(code)).is('used_at', null).maybeSingle()).data
      : null;
    if (!hit) {
      if (!(await allow('code_fail', ip, 8, HOUR))) return TOO_MANY;
      return { error: 'That code did not work. Check it against the message I sent you, or leave it blank to use your purchase email.', email };
    }
    purchaseId = hit.purchase_id;
    // Tie the purchase to this email so the verified link can activate it (unless that email already owns another purchase).
    const { data: owner } = await db.from('pb_purchases').select('id').eq('email', email).maybeSingle();
    if (!owner) await db.from('pb_purchases').update({ email }).eq('id', purchaseId);
  } else {
    const { data: purchase } = await db.from('pb_purchases').select('id').eq('email', email).maybeSingle();
    purchaseId = purchase?.id ?? null;
  }

  if (!purchaseId) redirect(`/2027/waitlist?email=${encodeURIComponent(email)}`);

  const origin = await requestOrigin();
  const next = '/2027/onboarding';
  try {
    // Our own email (link + code): works in any browser, whatever the Supabase email templates say.
    const sent = await sendSignInEmail(db, {
      email, origin, next, ttlMs: 30 * 60_000, withCode: true, name,
      subject: 'Your link to open the 2027 Playbook dashboard',
      heading: 'Confirm your email',
      intro: 'Thanks for getting The 2027 Life Playbook. Tap the button to confirm it is you and open your dashboard.',
      button: 'Open my dashboard',
      data: { name, reminder_consent: consent },
    });
    if (sent) return { sent: true, email, next };
  } catch (err) {
    console.error('[playbook] register email failed', err instanceof Error ? err.message : err);
    return { error: 'We could not send your sign-in email. Please try again in a minute.', email };
  }
  // No mailer configured: fall back to Supabase's own email.
  const sb = await pbUserClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${origin}/2027/auth/callback?next=${next}`, data: { name, reminder_consent: consent } },
  });
  if (error) {
    console.error('[playbook] register otp failed', error.message);
    return { error: 'We could not send your sign-in link. Please try again in a minute.', email };
  }
  return { sent: true, email, next };
}

/** Login by magic link. Always answers the same way, so it cannot be used to discover who has an account. */
export async function loginLinkAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!pbConfigured()) return UNAVAILABLE;
  const email = normalizeEmail(form.get('email'));
  if (!email) return { error: 'Please enter a valid email address.' };
  if (!(await allow('login_ip', await clientIp(), 15, HOUR)) || !(await allow('login_email', email, 5, HOUR))) return TOO_MANY;

  const origin = await requestOrigin();
  const next = safeNext(str(form.get('next'), 200));
  const db = pbAdminClient();

  // Buyers get our own email (link + code). Anyone else (e.g. the admin) falls back to Supabase's email.
  const { data: purchase } = await db.from('pb_purchases').select('id, name').eq('email', email).maybeSingle();
  if (purchase) {
    try {
      const sent = await sendSignInEmail(db, {
        email, origin, next, ttlMs: 30 * 60_000, withCode: true, name: purchase.name,
        subject: 'Your sign-in link for the 2027 Playbook',
        heading: 'Sign in to your dashboard',
        intro: 'Tap the button to sign in. It only takes a second.',
        button: 'Sign in',
      });
      if (sent) return { sent: true, email, next };
    } catch (err) {
      console.error('[playbook] login email failed', err instanceof Error ? err.message : err);
      return { sent: true, email, next }; // do not reveal anything; they can ask again
    }
  }
  const sb = await pbUserClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${origin}/2027/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) console.warn('[playbook] login link not sent:', error.message); // unknown email lands here; do not reveal it
  return { sent: true, email, next };
}

/** Sign in with the numeric code from the email, typed on the page that asked for it (works even if links don't). */
export async function verifyCodeAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!pbConfigured()) return UNAVAILABLE;
  const email = normalizeEmail(form.get('email'));
  const token = str(form.get('code'), 12).replace(/\s/g, '');
  const next = safeNext(str(form.get('next'), 200));
  if (!email) return { error: 'Something went wrong. Please request a new email.' };
  if (!/^\d{6,10}$/.test(token)) return { error: 'The code is made of numbers only. Check the email and try again.', sent: true, email, next };
  if (!(await allow('code_try_ip', await clientIp(), 20, HOUR)) || !(await allow('code_try', email, 8, HOUR))) return { ...TOO_MANY, sent: true, email, next };

  const sb = await pbUserClient();
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error || !data.user) return { error: 'That code did not work or has expired. Use the newest email, or request a new one.', sent: true, email, next };
  redirect(await finishSignIn(sb, next, data.user));
}

/** Login by email + password (set later in Settings). */
export async function loginPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!pbConfigured()) return UNAVAILABLE;
  const email = normalizeEmail(form.get('email'));
  const password = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
  if (!email || !password) return { error: 'Enter your email and password.' };
  if (!(await allow('login_ip', await clientIp(), 15, HOUR)) || !(await allow('login_email', email, 8, HOUR))) return TOO_MANY;

  const sb = await pbUserClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: 'That email and password do not match. You can also sign in with an email link.', email };
  redirect(safeNext(str(form.get('next'), 200)));
}

export async function joinWaitlistAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!pbConfigured()) return UNAVAILABLE;
  if (str(form.get('website'), 100)) return { ok: true };
  const email = normalizeEmail(form.get('email'));
  if (!email) return { error: 'Please enter a valid email address.' };
  if (!(await allow('waitlist_ip', await clientIp(), 6, HOUR))) return TOO_MANY;
  const { error } = await pbAdminClient().from('pb_waitlist').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
  if (error) {
    console.error('[playbook] waitlist failed', error.message);
    return { error: 'Could not save that. Please try again.', email };
  }
  return { ok: true, email };
}

export async function signOutAction() {
  await (await pbUserClient()).auth.signOut();
  redirect('/2027');
}
