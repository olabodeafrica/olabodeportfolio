// The 2027 Life Playbook calendar. Single source of truth; must match the PDF exactly.
// All dates are calendar dates (no time of day), handled as UTC-midnight Dates so that
// DST and the server's time zone can never shift a week boundary.

const DAY = 86_400_000;

/** Monday 4 Jan 2027. */
export const WEEK_1_START = Date.UTC(2027, 0, 4);
export const LAST_WEEK = 52;
export const SPRINT_LENGTH = 13;

export type PlaybookPosition =
  | { phase: 'kickoff'; week: 0; sprint: null; weekInSprint: null; isReviewWeek: false }
  | { phase: 'week'; week: number; sprint: 1 | 2 | 3 | 4; weekInSprint: number; isReviewWeek: boolean };

/** Parse 'YYYY-MM-DD' (or take a Date's UTC y/m/d) into a UTC-midnight timestamp. */
export function toDayStamp(d: string | Date): number {
  if (typeof d === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (!m) throw new Error(`Expected YYYY-MM-DD, got "${d}"`);
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  }
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function formatYmd(stamp: number): string {
  return new Date(stamp).toISOString().slice(0, 10);
}

/**
 * Dev only: PLAYBOOK_DEV_TODAY=YYYY-MM-DD pretends "today" is that date, so the dashboard can be
 * tested mid-year (see scripts/seed-playbook-test.mjs). Ignored in production builds.
 */
function devToday(): string | null {
  const v = process.env.PLAYBOOK_DEV_TODAY;
  return process.env.NODE_ENV !== 'production' && v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

/** Today's calendar date in a given IANA time zone, as 'YYYY-MM-DD'. */
export function todayInZone(timeZone = 'Africa/Lagos', now?: Date): string {
  if (!now) {
    const fake = devToday();
    if (fake) return fake;
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now ?? new Date());
}

function assertWeek(n: number) {
  if (!Number.isInteger(n) || n < 0 || n > LAST_WEEK) throw new RangeError(`Week must be an integer 0–${LAST_WEEK}, got ${n}`);
}

/** First day (Monday) of week n, as 'YYYY-MM-DD'. Week 0 starts Mon 28 Dec 2026. */
export function weekStart(n: number): string {
  assertWeek(n);
  return formatYmd(WEEK_1_START + (n - 1) * 7 * DAY);
}

/** Last day (Sunday) of week n, as 'YYYY-MM-DD'. Week 52 ends Sun 2 Jan 2028. */
export function weekEnd(n: number): string {
  assertWeek(n);
  return formatYmd(WEEK_1_START + ((n - 1) * 7 + 6) * DAY);
}

/** The seven dates (Mon..Sun) of week n. */
export function weekDays(n: number): string[] {
  assertWeek(n);
  return Array.from({ length: 7 }, (_, i) => formatYmd(WEEK_1_START + ((n - 1) * 7 + i) * DAY));
}

/** Sprint (1–4) for a week 1–52; null for week 0 (Kickoff). */
export function sprintOfWeek(n: number): 1 | 2 | 3 | 4 | null {
  assertWeek(n);
  return n === 0 ? null : ((Math.floor((n - 1) / SPRINT_LENGTH) + 1) as 1 | 2 | 3 | 4);
}

/** The 13th week of each sprint (13, 26, 39, 52) is "Review & reset week". */
export function isReviewWeek(n: number): boolean {
  assertWeek(n);
  return n > 0 && n % SPRINT_LENGTH === 0;
}

export function describeWeek(n: number): PlaybookPosition {
  assertWeek(n);
  if (n === 0) return { phase: 'kickoff', week: 0, sprint: null, weekInSprint: null, isReviewWeek: false };
  return {
    phase: 'week',
    week: n,
    sprint: sprintOfWeek(n) as 1 | 2 | 3 | 4,
    weekInSprint: ((n - 1) % SPRINT_LENGTH) + 1,
    isReviewWeek: isReviewWeek(n),
  };
}

/**
 * Week number (0–52) a calendar date falls in, or null if it is outside the Playbook year
 * (before 28 Dec 2026 or after 2 Jan 2028).
 */
export function weekOfDate(date: string | Date): number | null {
  const days = Math.floor((toDayStamp(date) - WEEK_1_START) / DAY);
  const week = Math.floor(days / 7) + 1; // floor handles negatives: -7..-1 → week 0
  return week < 0 || week > LAST_WEEK ? null : week;
}

/** Position (week + sprint info) for a date, or null outside the Playbook year. */
export function positionOfDate(date: string | Date): PlaybookPosition | null {
  const w = weekOfDate(date);
  return w === null ? null : describeWeek(w);
}

/** Human label, e.g. "Week 12 · Sprint 1 · week 12 of 13" or "Kickoff week". */
export function weekLabel(n: number): string {
  const p = describeWeek(n);
  if (p.phase === 'kickoff') return 'Kickoff week';
  return `Week ${p.week} · Sprint ${p.sprint} · week ${p.weekInSprint} of ${SPRINT_LENGTH}${p.isReviewWeek ? ' · Review & reset' : ''}`;
}

/**
 * The week the app should treat as "current" for a date: the real week inside the year,
 * Kickoff (0) before it, and week 52 after it ends.
 */
export function currentWeek(date: string | Date): number {
  const days = Math.floor((toDayStamp(date) - WEEK_1_START) / DAY);
  const week = Math.floor(days / 7) + 1;
  return Math.min(LAST_WEEK, Math.max(0, week));
}
