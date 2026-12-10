import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import CheckinForm, { type CheckinInitial } from '@/components/playbook/CheckinForm';
import HabitGrid from '@/components/playbook/HabitGrid';
import { requireMember } from '@/lib/playbook/access';
import { pbUserClient } from '@/lib/playbook/db';
import { latestValue } from '@/lib/playbook/metrics';
import { currentWeek, todayInZone, weekDays, weekEnd, weekLabel, weekStart } from '@/lib/playbook-calendar';

export const metadata: Metadata = { title: { absolute: 'Weekly check-in — The 2027 Life Playbook' } };

const short = (ymd: string) => new Date(ymd + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const s = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export default async function WeekPage({ params }: { params: Promise<{ n: string }> }) {
  const raw = (await params).n;
  if (!/^\d{1,2}$/.test(raw) || Number(raw) > 52) notFound();
  const week = Number(raw);

  const { user, profile } = await requireMember({ next: `/2027/week/${week}` });
  const today = todayInZone(profile.timezone);
  const now = currentWeek(today);
  if (week > now) redirect(`/2027/week/${now}`); // future weeks are not open yet

  const sb = await pbUserClient();
  const [{ data: goals }, { data: habits }, { data: checkin }] = await Promise.all([
    sb.from('pb_goals').select('id, title, metric, unit, start_value').eq('user_id', user.id).order('position'),
    sb.from('pb_habits').select('id, name, tiny_version').eq('user_id', user.id).eq('active', true).order('created_at'),
    sb.from('pb_checkins').select('*').eq('user_id', user.id).eq('week_no', week).maybeSingle(),
  ]);
  const goalList = (goals ?? []) as { id: string; title: string; metric: string; unit: string; start_value: number }[];
  const habitList = (habits ?? []) as { id: string; name: string; tiny_version: string | null }[];
  const days = weekDays(week);

  const [{ data: moves }, { data: values }, { data: logs }] = await Promise.all([
    checkin ? sb.from('pb_checkin_moves').select('goal_id, move, done').eq('checkin_id', checkin.id) : Promise.resolve({ data: [] }),
    goalList.length ? sb.from('pb_goal_values').select('goal_id, week_no, value').in('goal_id', goalList.map(g => g.id)) : Promise.resolve({ data: [] }),
    habitList.length ? sb.from('pb_habit_logs').select('habit_id, date').eq('done', true).in('habit_id', habitList.map(h => h.id)) : Promise.resolve({ data: [] }),
  ]);

  const doneByHabit: Record<string, string[]> = {};
  for (const l of (logs ?? []) as { habit_id: string; date: string }[]) (doneByHabit[l.habit_id] ??= []).push(l.date);
  const allValues = (values ?? []) as { goal_id: string; week_no: number; value: number }[];

  const initial: CheckinInitial = {
    oneThing: s(checkin?.one_thing), energy: checkin?.energy ?? null,
    earned: s(checkin?.earned), spent: s(checkin?.spent), saved: s(checkin?.saved),
    wins: s(checkin?.wins), lesson: s(checkin?.lesson), completed: !!checkin?.completed_at,
    moves: goalList.map(g => {
      const mine = allValues.filter(v => v.goal_id === g.id).map(v => ({ week_no: v.week_no, value: Number(v.value) }));
      const m = ((moves ?? []) as { goal_id: string; move: string | null; done: boolean }[]).find(x => x.goal_id === g.id);
      const thisWeek = mine.find(v => v.week_no === week);
      return {
        goalId: g.id, title: g.title, metric: g.metric, unit: g.unit,
        latest: String(latestValue(Number(g.start_value), mine)),
        move: m?.move ?? '', done: m?.done ?? false, value: thisWeek ? String(thisWeek.value) : '',
      };
    }),
  };

  return (
    <>
      <header className="pb-dash__head">
        <p className="pb-eyebrow">{weekLabel(week)}</p>
        <h1>Weekly check-in</h1>
        <p className="pb-auth__lede">{short(weekStart(week))} to {short(weekEnd(week))}. Take two minutes. Nothing here needs to be perfect.</p>
      </header>
      <CheckinForm week={week} currency={profile.currency} initial={initial}>
        <HabitGrid habits={habitList.map(h => ({ id: h.id, name: h.name, tiny: h.tiny_version }))} days={days} today={today} initial={doneByHabit} />
      </CheckinForm>
      <p className="pb-fine pb-back"><Link href="/2027/dashboard">Back to dashboard</Link></p>
    </>
  );
}
