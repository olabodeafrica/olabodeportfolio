'use server';

import { redirect } from 'next/navigation';
import { pbAdminClient, pbConfigured, pbUserClient } from '@/lib/playbook/db';
import { hashCode, normalizeCode, normalizeEmail } from '@/lib/playbook/codes';
import { requestOrigin, safeNext } from '@/lib/playbook/origin';
import { HOUR, allow, clientIp } from '@/lib/playbook/rate-limit';

export type FormState = { error?: string; sent?: boolean; email?: string; ok?: boolean };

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
      return { error: 'That code did not work. Check it against your Selar delivery message, or leave it blank to use your purchase email.', email };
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

  const sb = await pbUserClient();
  const origin = await requestOrigin();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${origin}/2027/auth/callback?next=/2027/onboarding`,
      data: { name, reminder_consent: consent },
    },
  });
  if (error) {
    console.error('[playbook] register otp failed', error.message);
    return { error: 'We could not send your sign-in link. Please try again in a minute.', email };
  }
  return { sent: true, email };
}

/** Login by magic link. Always answers the same way, so it cannot be used to discover who has an account. */
export async function loginLinkAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!pbConfigured()) return UNAVAILABLE;
  const email = normalizeEmail(form.get('email'));
  if (!email) return { error: 'Please enter a valid email address.' };
  if (!(await allow('login_ip', await clientIp(), 15, HOUR)) || !(await allow('login_email', email, 5, HOUR))) return TOO_MANY;

  const sb = await pbUserClient();
  const origin = await requestOrigin();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${origin}/2027/auth/callback?next=${encodeURIComponent(safeNext(str(form.get('next'), 200)))}` },
  });
  if (error) console.warn('[playbook] login link not sent:', error.message); // unknown email lands here; do not reveal it
  return { sent: true, email };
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
