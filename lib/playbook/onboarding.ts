import { LIFE_AREAS } from '@/lib/playbook-config';

export type GoalInput = { title: string; area: string; metric: string; start: number; target: number; unit: string; why: string };
export type HabitInput = { name: string; goal: number | null; tiny: string }; // goal = 1-based position, or null
export type OnboardingInput = {
  word: string; goals: GoalInput[]; habits: HabitInput[];
  reminder: { day: number; time: string; timezone: string; enabled: boolean };
};

const AREA_IDS: string[] = LIFE_AREAS.map(a => a.id);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : NaN);

export function validTimeZone(tz: string): boolean {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}

/** Server-side validation of the wizard payload. Never trust the client. */
export function validateOnboarding(raw: unknown): { ok: true; value: OnboardingInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Something went wrong. Please try again.' };
  const r = raw as Record<string, unknown>;

  const word = text(r.word, 40);
  if (!word) return { ok: false, error: 'Choose your word for 2027.' };

  const rawGoals = Array.isArray(r.goals) ? r.goals.slice(0, 3) : [];
  if (!rawGoals.length) return { ok: false, error: 'Add at least one Big 3 goal.' };
  const goals: GoalInput[] = [];
  for (const [i, g] of rawGoals.entries()) {
    const o = (g ?? {}) as Record<string, unknown>;
    const n = i + 1;
    const goal: GoalInput = {
      title: text(o.title, 140), area: text(o.area, 20), metric: text(o.metric, 80),
      start: num(o.start), target: num(o.target), unit: text(o.unit, 24), why: text(o.why, 500),
    };
    if (!goal.title) return { ok: false, error: `Goal ${n}: give it a title.` };
    if (!AREA_IDS.includes(goal.area)) return { ok: false, error: `Goal ${n}: pick a life area.` };
    if (!goal.metric) return { ok: false, error: `Goal ${n}: what number will you track?` };
    if (Number.isNaN(goal.start)) return { ok: false, error: `Goal ${n}: enter a starting number.` };
    if (Number.isNaN(goal.target)) return { ok: false, error: `Goal ${n}: enter a target number.` };
    goals.push(goal);
  }

  const rawHabits = Array.isArray(r.habits) ? r.habits.slice(0, 3) : [];
  const habits: HabitInput[] = [];
  for (const h of rawHabits) {
    const o = (h ?? {}) as Record<string, unknown>;
    const name = text(o.name, 80);
    if (!name) continue; // blank rows are simply ignored
    const link = o.goal === null || o.goal === '' || o.goal === undefined ? null : num(o.goal);
    habits.push({ name, tiny: text(o.tiny, 140), goal: link !== null && Number.isInteger(link) && link >= 1 && link <= goals.length ? link : null });
  }

  const rem = (r.reminder ?? {}) as Record<string, unknown>;
  const day = num(rem.day);
  const time = text(rem.time, 5);
  const timezone = text(rem.timezone, 64);
  if (!Number.isInteger(day) || day < 0 || day > 6) return { ok: false, error: 'Choose a reminder day.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, error: 'Choose a reminder time.' };
  if (!validTimeZone(timezone)) return { ok: false, error: 'Choose a valid time zone.' };

  return { ok: true, value: { word, goals, habits, reminder: { day, time, timezone, enabled: rem.enabled === true } } };
}
