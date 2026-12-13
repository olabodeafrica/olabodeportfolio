import { NextResponse } from 'next/server';
import { getAccess } from '@/lib/playbook/access';
import { pbAdminClient, pbUserClient } from '@/lib/playbook/db';

export const dynamic = 'force-dynamic';

// "Export my data": everything held about the signed-in person, as one JSON download.
export async function GET() {
  const { user, activated } = await getAccess();
  if (!user || !activated) return new NextResponse('Unauthorized', { status: 401 });

  const sb = await pbUserClient(); // RLS guarantees only this person's rows come back
  const [profile, goals, habits, checkins, downloads] = await Promise.all([
    sb.from('pb_profiles').select('name, word_2027, currency, timezone, reminder_day, reminder_time, reminder_consent, onboarded_at, created_at').eq('id', user.id).maybeSingle(),
    sb.from('pb_goals').select('id, position, title, area, metric, start_value, target_value, unit, why').order('position'),
    sb.from('pb_habits').select('id, name, goal_id, tiny_version, active'),
    sb.from('pb_checkins').select('id, week_no, one_thing, energy, earned, spent, saved, wins, lesson, completed_at, created_at, updated_at').order('week_no'),
    sb.from('pb_download_log').select('master_version, copy_id, created_at').order('created_at'),
  ]);
  const goalIds = (goals.data ?? []).map(g => g.id), habitIds = (habits.data ?? []).map(h => h.id), checkinIds = (checkins.data ?? []).map(c => c.id);
  const [values, logs, moves, purchase] = await Promise.all([
    goalIds.length ? sb.from('pb_goal_values').select('goal_id, week_no, value').in('goal_id', goalIds) : { data: [] },
    habitIds.length ? sb.from('pb_habit_logs').select('habit_id, date, done').in('habit_id', habitIds) : { data: [] },
    checkinIds.length ? sb.from('pb_checkin_moves').select('checkin_id, goal_id, move, done').in('checkin_id', checkinIds) : { data: [] },
    pbAdminClient().from('pb_purchases').select('order_id, source, purchased_at').eq('activated_user_id', user.id).maybeSingle(),
  ]);

  const body = {
    exportedAt: new Date().toISOString(), account: { email: user.email },
    profile: profile.data, purchase: purchase.data, goals: goals.data, goalValues: values.data,
    habits: habits.data, habitLogs: logs.data, checkins: checkins.data, checkinMoves: moves.data, playbookDownloads: downloads.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="2027-playbook-data.json"', 'Cache-Control': 'no-store' },
  });
}
