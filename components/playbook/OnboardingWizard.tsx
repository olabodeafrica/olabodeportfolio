'use client';
import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { completeOnboardingAction } from '@/app/2027/(app)/onboarding/actions';
import { LIFE_AREAS } from '@/lib/playbook-config';

type Goal = { title: string; area: string; metric: string; start: string; target: string; unit: string; why: string };
type Habit = { name: string; goal: string; tiny: string };
const blankGoal = (): Goal => ({ title: '', area: '', metric: '', start: '', target: '', unit: '', why: '' });
const blankHabit = (): Habit => ({ name: '', goal: '', tiny: '' });
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STEPS = ['Your word', 'Big 3', 'Habits', 'Reminder', 'Done'];

export default function OnboardingWizard({ defaultName, defaultConsent }: { defaultName: string; defaultConsent: boolean }) {
  const [step, setStep] = useState(0);
  const [word, setWord] = useState('');
  const [goals, setGoals] = useState<Goal[]>([blankGoal()]);
  const [habits, setHabits] = useState<Habit[]>([blankHabit()]);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('18:00');
  const [enabled, setEnabled] = useState(defaultConsent);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  const zones = useMemo(() => {
    try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); }
    catch { return ['Africa/Lagos', 'Africa/Nairobi', 'Africa/Accra', 'Africa/Johannesburg', 'Europe/London', 'America/New_York', 'UTC']; }
  }, []);
  const [timezone, setTimezone] = useState(() => {
    try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return z && zones.includes(z) ? z : 'Africa/Lagos'; } catch { return 'Africa/Lagos'; }
  });

  const setGoal = (i: number, patch: Partial<Goal>) => setGoals(g => g.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setHabit = (i: number, patch: Partial<Habit>) => setHabits(h => h.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  function next() {
    setError('');
    if (step === 0 && !word.trim()) return setError('Choose one word to carry through 2027.');
    if (step === 1) {
      for (const [i, g] of goals.entries()) {
        const n = `Goal ${i + 1}`;
        if (!g.title.trim()) return setError(`${n}: give it a title.`);
        if (!g.area) return setError(`${n}: pick a life area.`);
        if (!g.metric.trim()) return setError(`${n}: what number will you track?`);
        if (g.start.trim() === '' || Number.isNaN(Number(g.start))) return setError(`${n}: enter a starting number.`);
        if (g.target.trim() === '' || Number.isNaN(Number(g.target))) return setError(`${n}: enter a target number.`);
      }
    }
    if (step === 3) return submit();
    setStep(s => s + 1);
  }

  function submit() {
    start(async () => {
      const res = await completeOnboardingAction({
        word, reminder: { day, time, timezone, enabled },
        goals: goals.map(g => ({ ...g, start: Number(g.start), target: Number(g.target) })),
        habits: habits.map(h => ({ name: h.name, tiny: h.tiny, goal: h.goal ? Number(h.goal) : null })),
      });
      if (res.ok) setStep(4); else setError(res.error);
    });
  }

  return (
    <div className="pb-wizard">
      <ol className="pb-steps" aria-label="Setup progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}>
            <span>{i + 1}</span><em>{s}</em>
          </li>
        ))}
      </ol>

      {error && <p className="pb-error" role="alert">{error}</p>}

      {step === 0 && (
        <section className="pb-form">
          <h1>{defaultName ? `Welcome, ${defaultName}.` : 'Welcome.'} What is your word for 2027?</h1>
          <p className="pb-auth__lede">One word that you want the year to be about. It sits at the top of your dashboard.</p>
          <label>My word for 2027
            <input value={word} onChange={e => setWord(e.target.value)} maxLength={40} placeholder="Build, Rest, Courage…" autoFocus />
          </label>
        </section>
      )}

      {step === 1 && (
        <section className="pb-form">
          <h1>Your Big 3</h1>
          <p className="pb-auth__lede">Up to three goals that matter most. Each gets a number you can watch move.</p>
          {goals.map((g, i) => (
            <fieldset key={i} className="pb-fieldset">
              <legend>Goal {i + 1}</legend>
              <label>Goal
                <input value={g.title} onChange={e => setGoal(i, { title: e.target.value })} maxLength={140} placeholder="Save an emergency fund" />
              </label>
              <label>Life area
                <select value={g.area} onChange={e => setGoal(i, { area: e.target.value })}>
                  <option value="">Choose…</option>
                  {LIFE_AREAS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
              </label>
              <label>Scoreboard metric (the number you will track)
                <input value={g.metric} onChange={e => setGoal(i, { metric: e.target.value })} maxLength={80} placeholder="Amount saved" />
              </label>
              <div className="pb-row3">
                <label>Starting number
                  <input value={g.start} onChange={e => setGoal(i, { start: e.target.value })} inputMode="decimal" placeholder="0" />
                </label>
                <label>Target number
                  <input value={g.target} onChange={e => setGoal(i, { target: e.target.value })} inputMode="decimal" placeholder="500000" />
                </label>
                <label>Unit
                  <input value={g.unit} onChange={e => setGoal(i, { unit: e.target.value })} maxLength={24} placeholder="₦, kg, books" />
                </label>
              </div>
              <label>Why it matters (optional)
                <textarea value={g.why} onChange={e => setGoal(i, { why: e.target.value })} maxLength={500} />
              </label>
              {goals.length > 1 && <button type="button" className="pb-linkbtn" onClick={() => setGoals(gs => gs.filter((_, j) => j !== i))}>Remove goal {i + 1}</button>}
            </fieldset>
          ))}
          {goals.length < 3 && <button type="button" className="pb-btn pb-btn--sm" onClick={() => setGoals(g => [...g, blankGoal()])}>+ Add another goal</button>}
        </section>
      )}

      {step === 2 && (
        <section className="pb-form">
          <h1>Keystone habits</h1>
          <p className="pb-auth__lede">Up to three small habits that make your Big 3 easier. Give each a tiny version for hard days. You can skip this.</p>
          {habits.map((h, i) => (
            <fieldset key={i} className="pb-fieldset">
              <legend>Habit {i + 1}</legend>
              <label>Habit
                <input value={h.name} onChange={e => setHabit(i, { name: e.target.value })} maxLength={80} placeholder="Walk after dinner" />
              </label>
              <label>Supports which goal?
                <select value={h.goal} onChange={e => setHabit(i, { goal: e.target.value })}>
                  <option value="">None in particular</option>
                  {goals.map((g, gi) => <option key={gi} value={gi + 1}>{g.title.trim() || `Goal ${gi + 1}`}</option>)}
                </select>
              </label>
              <label>Tiny version
                <input value={h.tiny} onChange={e => setHabit(i, { tiny: e.target.value })} maxLength={140} placeholder="Put on my shoes and step outside" />
              </label>
              {habits.length > 1 && <button type="button" className="pb-linkbtn" onClick={() => setHabits(hs => hs.filter((_, j) => j !== i))}>Remove habit {i + 1}</button>}
            </fieldset>
          ))}
          {habits.length < 3 && <button type="button" className="pb-btn pb-btn--sm" onClick={() => setHabits(h => [...h, blankHabit()])}>+ Add another habit</button>}
        </section>
      )}

      {step === 3 && (
        <section className="pb-form">
          <h1>Your weekly reset</h1>
          <p className="pb-auth__lede">Fifteen minutes, once a week. Pick the day and time you would like a nudge.</p>
          <label>Day
            <select value={day} onChange={e => setDay(Number(e.target.value))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          </label>
          <label>Time
            <input type="time" value={time} onChange={e => setTime(e.target.value)} />
          </label>
          <label>Time zone
            <select value={timezone} onChange={e => setTimezone(e.target.value)}>{zones.map(z => <option key={z} value={z}>{z}</option>)}</select>
          </label>
          <label className="pb-check">
            <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
            <span>Email me a reminder at this time. You can change or stop it any time in Settings.</span>
          </label>
        </section>
      )}

      {step === 4 && (
        <section className="pb-form">
          <h1>You are set.</h1>
          <p className="pb-auth__lede">Your Big 3, habits and reminder are saved. Start this week; there is nothing to catch up on.</p>
          <Link href="/2027/dashboard" className="pb-btn pb-btn--primary">Go to my dashboard</Link>
        </section>
      )}

      {step < 4 && (
        <div className="pb-wizard__nav">
          {step > 0 && <button type="button" className="pb-btn" onClick={() => { setError(''); setStep(s => s - 1); }} disabled={pending}>Back</button>}
          <button type="button" className="pb-btn pb-btn--primary" onClick={next} disabled={pending}>
            {step === 3 ? (pending ? 'Saving…' : 'Finish') : step === 2 && habits.every(h => !h.name.trim()) ? 'Skip for now' : 'Continue'}
          </button>
        </div>
      )}
    </div>
  );
}
