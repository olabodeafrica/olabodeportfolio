// RLS isolation test. Needs a real Supabase project with supabase/migrations/20261210_playbook_2027.sql applied,
// so it only runs when PLAYBOOK_RLS_TEST=1 (use a dev/staging project, never production):
//
//   PLAYBOOK_RLS_TEST=1 NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… npm test
//
// It creates two throwaway users, has user A write data, and checks user B can neither read nor tamper with it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const enabled = process.env.PLAYBOOK_RLS_TEST === '1';
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;

describe.skipIf(!enabled)('Playbook RLS', () => {
  // describe bodies still execute when skipped, so only build the client when enabled.
  const admin = (enabled ? createClient(URL, SERVICE, { auth: { persistSession: false } }) : null) as unknown as SupabaseClient;
  const stamp = Date.now();
  const users = [0, 1].map((i) => ({ email: `rls-${stamp}-${i}@example.test`, password: `Pw-${stamp}-${i}-aA1!`, id: '', db: null as unknown as SupabaseClient }));
  let goalId = '', checkinId = '', habitId = '';

  beforeAll(async () => {
    for (const u of users) {
      const { data, error } = await admin.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true });
      if (error) throw error;
      u.id = data.user.id;
      u.db = createClient(URL, ANON, { auth: { persistSession: false } });
      const { error: signInErr } = await u.db.auth.signInWithPassword({ email: u.email, password: u.password });
      if (signInErr) throw signInErr;
    }
    const [a] = users;
    await a.db.from('pb_profiles').insert({ id: a.id, name: 'A', word_2027: 'Secret' }).throwOnError();
    goalId = (await a.db.from('pb_goals').insert({ user_id: a.id, position: 1, title: 'A goal', area: 'money', metric: 'Savings', start_value: 0, target_value: 100 }).select('id').single().throwOnError()).data!.id;
    await a.db.from('pb_goal_values').insert({ goal_id: goalId, week_no: 1, value: 10 }).throwOnError();
    habitId = (await a.db.from('pb_habits').insert({ user_id: a.id, name: 'Walk', goal_id: goalId }).select('id').single().throwOnError()).data!.id;
    await a.db.from('pb_habit_logs').insert({ habit_id: habitId, date: '2027-01-04', done: true }).throwOnError();
    checkinId = (await a.db.from('pb_checkins').insert({ user_id: a.id, week_no: 1, one_thing: 'Private', earned: 500000 }).select('id').single().throwOnError()).data!.id;
    await a.db.from('pb_checkin_moves').insert({ checkin_id: checkinId, goal_id: goalId, move: 'x' }).throwOnError();
  });

  afterAll(async () => {
    for (const u of users) if (u.id) await admin.auth.admin.deleteUser(u.id);
    await admin.from('pb_waitlist').delete().eq('email', `w-${stamp}@example.test`);
  });

  it('user A can read their own data', async () => {
    const { data } = await users[0].db.from('pb_checkins').select('id');
    expect(data).toHaveLength(1);
  });

  it.each(['pb_profiles', 'pb_goals', 'pb_goal_values', 'pb_habits', 'pb_habit_logs', 'pb_checkins', 'pb_checkin_moves'])(
    "user B cannot read A's rows in %s", async (table) => {
      const { data, error } = await users[1].db.from(table).select('*');
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

  it("user B cannot update or delete A's check-in", async () => {
    await users[1].db.from('pb_checkins').update({ one_thing: 'hacked' }).eq('id', checkinId);
    await users[1].db.from('pb_checkins').delete().eq('id', checkinId);
    const { data } = await admin.from('pb_checkins').select('one_thing').eq('id', checkinId).single();
    expect(data?.one_thing).toBe('Private');
  });

  it("user B cannot write into A's goal or check-in", async () => {
    expect((await users[1].db.from('pb_goal_values').insert({ goal_id: goalId, week_no: 2, value: 1 })).error).not.toBeNull();
    expect((await users[1].db.from('pb_checkin_moves').insert({ checkin_id: checkinId, goal_id: goalId, move: 'x' })).error).not.toBeNull();
    expect((await users[1].db.from('pb_checkins').insert({ user_id: users[0].id, week_no: 2 })).error).not.toBeNull();
  });

  it("user B cannot link their habit to A's goal", async () => {
    const { error } = await users[1].db.from('pb_habits').insert({ user_id: users[1].id, name: 'x', goal_id: goalId });
    expect(error).not.toBeNull();
  });

  it.each(['pb_purchases', 'pb_activation_codes', 'pb_waitlist', 'pb_reminder_log', 'pb_rate_events'])(
    'server-only table %s is invisible to signed-in users', async (table) => {
      await admin.from('pb_waitlist').upsert({ email: `w-${stamp}@example.test` });
      const { data } = await users[0].db.from(table).select('*');
      expect(data ?? []).toEqual([]);
    });
});
