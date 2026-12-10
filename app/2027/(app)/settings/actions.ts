'use server';

import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/admin-auth';
import { getAccess } from '@/lib/playbook/access';
import { pbAdminClient, pbUserClient } from '@/lib/playbook/db';
import { validTimeZone } from '@/lib/playbook/onboarding';

export type SettingsState = { ok?: boolean; error?: string };

export async function saveSettingsAction(_p: SettingsState, form: FormData): Promise<SettingsState> {
  const { user, activated } = await getAccess();
  if (!user || !activated) return { error: 'Please sign in again.' };

  const day = Number(form.get('day')), time = String(form.get('time') ?? ''), timezone = String(form.get('timezone') ?? '');
  const currency = String(form.get('currency') ?? '').toUpperCase(), name = String(form.get('name') ?? '').trim().slice(0, 80);
  const word = String(form.get('word') ?? '').trim().slice(0, 40), enabled = form.get('enabled') === 'on';
  if (!Number.isInteger(day) || day < 0 || day > 6) return { error: 'Choose a reminder day.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: 'Choose a reminder time.' };
  if (!validTimeZone(timezone)) return { error: 'Choose a valid time zone.' };
  if (!/^[A-Z]{3}$/.test(currency)) return { error: 'Choose a currency.' };

  const { error } = await (await pbUserClient()).from('pb_profiles').update({
    name: name || null, word_2027: word || null, reminder_day: day, reminder_time: time, timezone, currency,
    reminder_consent: enabled,
    // Turning reminders back on is an explicit choice, so it clears an earlier unsubscribe.
    ...(enabled ? { reminders_stopped_at: null } : {}),
  }).eq('id', user.id);
  if (error) { console.error('[playbook] settings', error.message); return { error: 'Could not save. Please try again.' }; }
  return { ok: true };
}

export async function setPasswordAction(_p: SettingsState, form: FormData): Promise<SettingsState> {
  const password = String(form.get('password') ?? '');
  if (password.length < 8) return { error: 'Use at least 8 characters.' };
  if (password.length > 72) return { error: 'That password is too long (72 characters at most).' };
  const { error } = await (await pbUserClient()).auth.updateUser({ password });
  return error ? { error: 'Could not set that password. Try a different one.' } : { ok: true };
}

/** Hard delete: removing the auth user cascades to every pb_* row that belongs to them. */
export async function deleteAccountAction(_p: SettingsState, form: FormData): Promise<SettingsState> {
  if (String(form.get('confirm') ?? '').trim() !== 'DELETE') return { error: 'Type DELETE to confirm.' };
  const { user, activated } = await getAccess();
  if (!user || !activated) return { error: 'Please sign in again.' };
  if (isAdmin(user) as boolean) return { error: 'The admin account cannot be deleted from here.' };

  const admin = pbAdminClient();
  if (user.email) await admin.from('pb_waitlist').delete().eq('email', user.email.toLowerCase());
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) { console.error('[playbook] delete account', error.message); return { error: 'Could not delete your account. Please try again or email me.' }; }
  await (await pbUserClient()).auth.signOut().catch(() => undefined);
  redirect('/2027');
}
