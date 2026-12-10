import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/admin-auth';
import { pbAdminClient, pbUserClient } from './db';

export type Profile = {
  id: string; name: string | null; word_2027: string | null; currency: string; timezone: string;
  reminder_day: number; reminder_time: string; reminder_consent: boolean; onboarded_at: string | null;
};

/**
 * Link a signed-in, email-verified user to their purchase. Returns true if they are a buyer.
 * Safe to call repeatedly. Once a purchase is activated, any activation codes for it are spent.
 */
export async function activatePurchase(user: User): Promise<boolean> {
  const admin: boolean = isAdmin(user); // (a plain boolean: avoids the type guard narrowing `user` to never below)
  if (admin) return true;
  if (!user.email || !user.email_confirmed_at) return false;
  const db = pbAdminClient();

  const { data: existing } = await db.from('pb_purchases').select('id').eq('activated_user_id', user.id).limit(1).maybeSingle();
  if (existing) return true;

  const { data: purchase } = await db.from('pb_purchases').select('id, activated_user_id').eq('email', user.email.toLowerCase()).maybeSingle();
  if (!purchase) return false;
  if (purchase.activated_user_id && purchase.activated_user_id !== user.id) return false;

  await db.from('pb_purchases').update({ activated_user_id: user.id }).eq('id', purchase.id);
  await db.from('pb_activation_codes').update({ used_at: new Date().toISOString() }).eq('purchase_id', purchase.id).is('used_at', null);
  return true;
}

/** Create the profile row on first sign-in (name and reminder consent come from the registration form). */
export async function ensureProfile(user: User): Promise<void> {
  const meta = (user.user_metadata ?? {}) as { name?: unknown; reminder_consent?: unknown };
  await pbAdminClient().from('pb_profiles').upsert(
    {
      id: user.id,
      name: typeof meta.name === 'string' ? meta.name.trim().slice(0, 80) || null : null,
      reminder_consent: meta.reminder_consent === true,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  );
}

/** The signed-in user (verified with Supabase, not just the cookie), their profile, and whether they are a buyer. */
export async function getAccess(): Promise<{ user: User | null; activated: boolean; profile: Profile | null }> {
  const sb = await pbUserClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { user: null, activated: false, profile: null };
  const activated = await activatePurchase(user);
  if (!activated) return { user, activated: false, profile: null };
  const { data: profile } = await sb.from('pb_profiles').select('*').eq('id', user.id).maybeSingle();
  return { user, activated: true, profile: (profile as Profile | null) ?? null };
}

/**
 * Guard for member pages. Sends visitors to the right place:
 * signed out → login, not a buyer → waitlist, buyer who has not finished setup → onboarding.
 */
export async function requireMember(opts: { onboarded?: boolean; next?: string } = { onboarded: true }): Promise<{ user: User; profile: Profile }> {
  const { user, activated, profile } = await getAccess();
  if (!user) redirect(opts.next ? `/2027/login?next=${encodeURIComponent(opts.next)}` : '/2027/login');
  if (!activated) redirect('/2027/waitlist');
  if (opts.onboarded !== false && !profile?.onboarded_at) redirect('/2027/onboarding');
  // Admin testing the app, or a profile row that has not been created yet: make one on the fly.
  if (!profile) {
    await ensureProfile(user);
    const { data } = await (await pbUserClient()).from('pb_profiles').select('*').eq('id', user.id).maybeSingle();
    return { user, profile: data as Profile };
  }
  return { user, profile };
}
