'use server';

import { getAccess } from '@/lib/playbook/access';
import { pbUserClient } from '@/lib/playbook/db';
import { todayInZone, weekOfDate } from '@/lib/playbook-calendar';

/** Tick or untick one habit on one day. Past days of the Playbook year are fine; the future is not. */
export async function toggleHabitAction(habitId: string, date: string, done: boolean): Promise<{ ok: boolean }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-9a-f-]{36}$/i.test(habitId)) return { ok: false };
  const { user, activated, profile } = await getAccess();
  if (!user || !activated || !profile) return { ok: false };
  if (weekOfDate(date) === null || date > todayInZone(profile.timezone)) return { ok: false };

  const sb = await pbUserClient(); // RLS: only habits that belong to this user can be written
  const { error } = done
    ? await sb.from('pb_habit_logs').upsert({ habit_id: habitId, date, done: true }, { onConflict: 'habit_id,date' })
    : await sb.from('pb_habit_logs').delete().eq('habit_id', habitId).eq('date', date);
  if (error) console.error('[playbook] toggle habit', error.message);
  return { ok: !error };
}
