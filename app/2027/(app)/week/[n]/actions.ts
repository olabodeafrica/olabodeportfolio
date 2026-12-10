'use server';

import { getAccess } from '@/lib/playbook/access';
import { validateCheckin } from '@/lib/playbook/checkin';
import { pbUserClient } from '@/lib/playbook/db';
import { currentWeek, todayInZone } from '@/lib/playbook-calendar';

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string };

/** Autosave a draft (complete = false) or finish the check-in (complete = true). Safe to call repeatedly. */
export async function saveCheckinAction(week: number, payload: unknown, complete: boolean): Promise<SaveResult> {
  if (!Number.isInteger(week) || week < 0 || week > 52) return { ok: false, error: 'Unknown week.' };
  const { user, activated, profile } = await getAccess();
  if (!user || !activated || !profile) return { ok: false, error: 'Please sign in again.' };
  if (week > currentWeek(todayInZone(profile.timezone))) return { ok: false, error: 'That week has not started yet.' };

  const sb = await pbUserClient(); // RLS applies to every write below
  const { data: goals } = await sb.from('pb_goals').select('id').eq('user_id', user.id);
  const v = validateCheckin(payload, (goals ?? []).map(g => g.id as string));
  if (!v.ok) return v;
  const c = v.value;
  const now = new Date().toISOString();

  const { data: checkin, error } = await sb.from('pb_checkins').upsert({
    user_id: user.id, week_no: week, one_thing: c.oneThing || null, energy: c.energy,
    earned: c.earned, spent: c.spent, saved: c.saved, wins: c.wins || null, lesson: c.lesson || null,
    ...(complete ? { completed_at: now } : {}),
  }, { onConflict: 'user_id,week_no' }).select('id').single();
  if (error || !checkin) { console.error('[playbook] checkin upsert', error?.message); return { ok: false, error: 'Could not save. Your changes are still on screen.' }; }

  if (c.moves.length) {
    const { error: mErr } = await sb.from('pb_checkin_moves').upsert(
      c.moves.map(m => ({ checkin_id: checkin.id, goal_id: m.goalId, move: m.move || null, done: m.done })),
      { onConflict: 'checkin_id,goal_id' },
    );
    if (mErr) { console.error('[playbook] moves upsert', mErr.message); return { ok: false, error: 'Could not save your moves.' }; }

    const values = c.moves.filter(m => m.value !== null).map(m => ({ goal_id: m.goalId, week_no: week, value: m.value }));
    if (values.length) {
      const { error: vErr } = await sb.from('pb_goal_values').upsert(values, { onConflict: 'goal_id,week_no' });
      if (vErr) { console.error('[playbook] goal values upsert', vErr.message); return { ok: false, error: 'Could not save your new numbers.' }; }
    }
  }
  return { ok: true, savedAt: now };
}
