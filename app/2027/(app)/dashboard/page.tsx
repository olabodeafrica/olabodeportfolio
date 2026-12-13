import type { Metadata } from 'next';
import Link from 'next/link';
import DownloadCard from '@/components/playbook/DownloadCard';
import HabitGrid from '@/components/playbook/HabitGrid';
import Sparkline from '@/components/playbook/Sparkline';
import { requireMember } from '@/lib/playbook/access';
import { pbUserClient } from '@/lib/playbook/db';
import { goalProgress, latestValue, needsFreshStart, sparkSeries, weekdayOf } from '@/lib/playbook/metrics';
import { LIFE_AREAS } from '@/lib/playbook-config';
import { currentWeek, todayInZone, weekDays, weekLabel } from '@/lib/playbook-calendar';

export const metadata: Metadata = { title: { absolute: 'Dashboard — The 2027 Life Playbook' } };

type Goal = { id: string; position: number; title: string; area: string; metric: string; start_value: number; target_value: number; unit: string };

function fmt(n: number, unit: string) {
  const v = Number(n).toLocaleString('en', { maximumFractionDigits: 2 });
  return /^[^\p{L}\p{N}\s]{1,3}$/u.test(unit) ? `${unit}${v}` : unit ? `${v} ${unit}` : v;
}

export default async function Dashboard() {
  // Buyers can use the page (and download the PDF) before they finish setting up.
  const { user, profile } = await requireMember({ onboarded: false });
  if (!profile.onboarded_at) {
    const first = (profile.name ?? '').trim().split(/\s+/)[0];
    return (
      <>
        <header className="pb-dash__head">
          <p className="pb-eyebrow">Your 2027 dashboard</p>
          <h1>{first ? `Welcome, ${first}.` : 'Welcome.'}</h1>
        </header>
        <DownloadCard />
        <div className="pb-cta">
          <div>
            <strong>Set up your dashboard</strong>
            <span>About 3 minutes: your word for 2027, your Big 3 and your habits. Do it now, or come back whenever you like.</span>
          </div>
          <Link href="/2027/onboarding" className="pb-btn pb-btn--primary">Set up my dashboard</Link>
        </div>
      </>
    );
  }
  const sb = await pbUserClient();
  const today = todayInZone(profile.timezone);
  const week = currentWeek(today);

  const [{ data: goalRows }, { data: habitRows }, { data: checkins }] = await Promise.all([
    sb.from('pb_goals').select('id, position, title, area, metric, start_value, target_value, unit').eq('user_id', user.id).order('position'),
    sb.from('pb_habits').select('id, name, tiny_version').eq('user_id', user.id).eq('active', true).order('created_at'),
    sb.from('pb_checkins').select('week_no, completed_at').eq('user_id', user.id).not('completed_at', 'is', null),
  ]);
  const goals = (goalRows ?? []) as Goal[];
  const habits = (habitRows ?? []) as { id: string; name: string; tiny_version: string | null }[];

  const [{ data: valueRows }, { data: logRows }] = await Promise.all([
    goals.length ? sb.from('pb_goal_values').select('goal_id, week_no, value').in('goal_id', goals.map(g => g.id)) : Promise.resolve({ data: [] }),
    habits.length ? sb.from('pb_habit_logs').select('habit_id, date').eq('done', true).in('habit_id', habits.map(h => h.id)) : Promise.resolve({ data: [] }),
  ]);

  const doneByHabit: Record<string, string[]> = {};
  for (const l of (logRows ?? []) as { habit_id: string; date: string }[]) (doneByHabit[l.habit_id] ??= []).push(l.date);

  const doneWeeks = ((checkins ?? []) as { week_no: number }[]).map(c => c.week_no);
  const lastCheckin = doneWeeks.length ? Math.max(...doneWeeks) : null;
  const thisWeekDone = doneWeeks.includes(week);
  const fresh = needsFreshStart({ currentWeek: week, lastCheckinWeek: lastCheckin, onboardedAt: profile.onboarded_at });
  const isSunday = weekdayOf(today) === 0;

  return (
    <>
      <header className="pb-dash__head">
        <p className="pb-eyebrow">{weekLabel(week)}</p>
        <h1>{profile.word_2027 ? <>Your word: <span>{profile.word_2027}</span></> : 'Your dashboard'}</h1>
      </header>

      {fresh && (
        <div className="pb-notice" role="status">
          <h2>Welcome back.</h2>
          <p>Start with this week; skip the past.</p>
        </div>
      )}

      <div className={`pb-cta${isSunday && !thisWeekDone ? ' is-sunday' : ''}`}>
        <div>
          <strong>{thisWeekDone ? 'This week’s check-in is done.' : isSunday ? 'It’s Sunday. Time for your weekly reset.' : 'Your weekly check-in'}</strong>
          <span>{thisWeekDone ? 'You can still edit it.' : 'About two minutes.'}</span>
        </div>
        <Link href={`/2027/week/${week}`} className={`pb-btn ${isSunday && !thisWeekDone ? 'pb-btn--primary' : ''}`}>
          {thisWeekDone ? 'Edit check-in' : 'Do this week’s check-in'}
        </Link>
      </div>

      <DownloadCard />

      <section aria-labelledby="big3">
        <h2 id="big3" className="pb-dash__h">Big 3</h2>
        <div className="pb-goals">
          {goals.map(g => {
            const vals = ((valueRows ?? []) as { goal_id: string; week_no: number; value: number }[]).filter(v => v.goal_id === g.id).map(v => ({ week_no: v.week_no, value: Number(v.value) }));
            const start = Number(g.start_value), target = Number(g.target_value);
            const latest = latestValue(start, vals);
            const pct = Math.round(goalProgress(start, target, latest) * 100);
            const area = LIFE_AREAS.find(a => a.id === g.area)?.label;
            return (
              <article key={g.id} className="pb-goal">
                <p className="pb-goal__area">{area}</p>
                <h3>{g.title}</h3>
                <div className="pb-goal__nums">
                  <div><b>{fmt(latest, g.unit)}</b><span>{g.metric}</span></div>
                  <Sparkline points={sparkSeries(start, vals)} label={`${g.metric} over time`} />
                </div>
                <div className="pb-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.title}: ${pct}% of the way to ${fmt(target, g.unit)}`}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <p className="pb-fine">{pct}% · from {fmt(start, g.unit)} to {fmt(target, g.unit)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="habits">
        <h2 id="habits" className="pb-dash__h">Habits this week</h2>
        <HabitGrid
          habits={habits.map(h => ({ id: h.id, name: h.name, tiny: h.tiny_version }))}
          days={weekDays(week)} today={today} initial={doneByHabit}
        />
      </section>
    </>
  );
}
