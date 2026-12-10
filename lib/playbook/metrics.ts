import { currentWeek, formatYmd, toDayStamp, weekOfDate } from '@/lib/playbook-calendar';

const DAY = 86_400_000;

/** (latest − start) / (target − start), clamped to 0..1. Works for goals that go down (target < start). */
export function goalProgress(start: number, target: number, latest: number): number {
  if (target === start) return latest === target ? 1 : 0;
  return Math.min(1, Math.max(0, (latest - start) / (target - start)));
}

export type GoalValue = { week_no: number; value: number };

/** Latest value (highest week) or the starting value if nothing is logged yet. */
export function latestValue(start: number, values: GoalValue[]): number {
  if (!values.length) return start;
  return [...values].sort((a, b) => a.week_no - b.week_no)[values.length - 1].value;
}

/** Sparkline points: the starting value, then each weekly value in week order. */
export function sparkSeries(start: number, values: GoalValue[]): number[] {
  return [start, ...[...values].sort((a, b) => a.week_no - b.week_no).map(v => v.value)];
}

/**
 * Habit streak that forgives one missed day per week: it only resets after TWO misses inside a 7-day window.
 * Counts days actually done. Today being unticked is not a miss yet (the day is still in progress).
 * Walks back only as far as the first logged day, so days before someone started never count against them.
 */
export function habitStreak(doneDates: Iterable<string>, today: string): number {
  const done = new Set(doneDates);
  if (!done.size) return 0;
  const earliest = toDayStamp([...done].sort()[0]);
  let d = toDayStamp(today);
  if (!done.has(formatYmd(d))) d -= DAY;
  const misses: number[] = [];
  let streak = 0;
  for (; d >= earliest; d -= DAY) {
    if (done.has(formatYmd(d))) { streak++; continue; }
    if (misses.some(m => m - d < 7 * DAY)) break; // second miss within the same 7-day window
    misses.push(d);
  }
  return streak;
}

/**
 * Fresh Start banner: no check-in for 2+ weeks. People who have never checked in are measured from the week
 * they onboarded, so a brand-new user never sees "welcome back".
 */
export function needsFreshStart(opts: { currentWeek: number; lastCheckinWeek: number | null; onboardedAt: string | null }): boolean {
  const baseline = opts.lastCheckinWeek ?? (opts.onboardedAt ? currentWeek(opts.onboardedAt.slice(0, 10)) : null);
  if (baseline === null) return false;
  return opts.currentWeek - baseline >= 2;
}

/** 0 = Sunday … 6 = Saturday for a 'YYYY-MM-DD' calendar date. */
export function weekdayOf(ymd: string): number {
  return new Date(toDayStamp(ymd)).getUTCDay();
}

export { weekOfDate };
