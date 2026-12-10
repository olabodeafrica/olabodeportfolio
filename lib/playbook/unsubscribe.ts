import { pbAdminClient } from './db';

/** Stop weekly reminders for the profile that owns this token. Returns false if the token is unknown. */
export async function stopReminders(token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return false;
  const { data, error } = await pbAdminClient().from('pb_profiles')
    .update({ reminder_consent: false, reminders_stopped_at: new Date().toISOString() })
    .eq('unsubscribe_token', token).select('id');
  return !error && !!data?.length;
}
