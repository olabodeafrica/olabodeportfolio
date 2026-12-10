'use server';

import { getAccess } from '@/lib/playbook/access';
import { pbUserClient } from '@/lib/playbook/db';
import { validateOnboarding } from '@/lib/playbook/onboarding';

export type OnboardingResult = { ok: true } | { ok: false; error: string };

// Writes with the signed-in user's own client, so row-level security applies exactly as it does everywhere else.
export async function completeOnboardingAction(payload: unknown): Promise<OnboardingResult> {
  const { user, activated } = await getAccess();
  if (!user || !activated) return { ok: false, error: 'Please sign in again.' };

  const v = validateOnboarding(payload);
  if (!v.ok) return v;
  const { word, goals, habits, reminder } = v.value;
  const sb = await pbUserClient();

  // Idempotent: re-running (e.g. after a dropped connection) replaces the earlier attempt instead of duplicating it.
  await sb.from('pb_habits').delete().eq('user_id', user.id);
  await sb.from('pb_goals').delete().eq('user_id', user.id);

  const { data: inserted, error: goalErr } = await sb.from('pb_goals').insert(
    goals.map((g, i) => ({
      user_id: user.id, position: i + 1, title: g.title, area: g.area, metric: g.metric,
      start_value: g.start, target_value: g.target, unit: g.unit, why: g.why || null,
    })),
  ).select('id, position');
  if (goalErr || !inserted) { console.error('[playbook] goals insert', goalErr?.message); return { ok: false, error: 'Could not save your goals. Please try again.' }; }
  const idByPos = new Map(inserted.map(g => [g.position as number, g.id as string]));

  if (habits.length) {
    const { error } = await sb.from('pb_habits').insert(
      habits.map(h => ({ user_id: user.id, name: h.name, tiny_version: h.tiny || null, goal_id: h.goal ? idByPos.get(h.goal) ?? null : null })),
    );
    if (error) { console.error('[playbook] habits insert', error.message); return { ok: false, error: 'Could not save your habits. Please try again.' }; }
  }

  const { error: profErr } = await sb.from('pb_profiles').upsert({
    id: user.id, word_2027: word, reminder_day: reminder.day, reminder_time: reminder.time,
    timezone: reminder.timezone, reminder_consent: reminder.enabled, onboarded_at: new Date().toISOString(),
  }, { onConflict: 'id' });
  if (profErr) { console.error('[playbook] profile upsert', profErr.message); return { ok: false, error: 'Could not save your settings. Please try again.' }; }
  return { ok: true };
}
