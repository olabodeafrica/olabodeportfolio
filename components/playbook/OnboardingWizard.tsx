'use client';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { completeOnboardingAction } from '@/app/2027/(app)/onboarding/actions';
import { formatValue, parseNumber } from '@/lib/playbook/format';
import { AREA_CARDS, GOAL_PRESETS, HABIT_IDEAS, REMINDER_TIMES, UNIT_IDEAS, WORD_IDEAS } from '@/lib/playbook/onboarding-presets';
import { LIFE_AREAS, type LifeAreaId } from '@/lib/playbook-config';

type Goal = { title: string; area: LifeAreaId | ''; metric: string; start: string; target: string; unit: string; why: string; idea: string };
type Habit = { name: string; tiny: string; area: LifeAreaId | '' };
type Screen = 'welcome' | 'word' | 'goal' | 'goals' | 'habits' | 'reminder' | 'done';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const blankGoal = (): Goal => ({ title: '', area: '', metric: '', start: '', target: '', unit: '', why: '', idea: '' });
const DRAFT_KEY = 'pb-onboarding-v2';
const STEP_OF: Partial<Record<Screen, number>> = { word: 1, goal: 2, goals: 2, habits: 3, reminder: 4 };
const MINUTES_LEFT: Partial<Record<Screen, string>> = { welcome: 'About 3 minutes', word: 'About 3 minutes left', goal: 'About 2 minutes left', goals: 'About 1 minute left', habits: 'About 1 minute left', reminder: 'Last step' };

export default function OnboardingWizard({ defaultName, defaultConsent, canDownload }: { defaultName: string; defaultConsent: boolean; canDownload: boolean }) {
  const first = defaultName.trim().split(/\s+/)[0] ?? '';
  const [screen, setScreen] = useState<Screen>('welcome');
  const [word, setWord] = useState('');
  const [goals, setGoals] = useState<Goal[]>([]);
  const [draft, setDraft] = useState<Goal>(blankGoal());
  const [editing, setEditing] = useState<number | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [customHabit, setCustomHabit] = useState('');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('18:00');
  const [enabled, setEnabled] = useState(defaultConsent);
  const [showWhy, setShowWhy] = useState(false);
  const [showZone, setShowZone] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const [hydrated, setHydrated] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const zones = useMemo(() => {
    try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); }
    catch { return ['Africa/Lagos', 'Africa/Nairobi', 'Africa/Accra', 'Africa/Johannesburg', 'Europe/London', 'America/New_York', 'UTC']; }
  }, []);
  const [timezone, setTimezone] = useState('Africa/Lagos');

  // Pick up the device's time zone, and any half-finished setup from this device (so a refresh never loses answers).
  useEffect(() => {
    try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; if (z) setTimezone(z); } catch { /* keep Lagos */ }
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
      if (d && typeof d === 'object') {
        if (typeof d.word === 'string') setWord(d.word);
        if (Array.isArray(d.goals)) setGoals(d.goals);
        if (Array.isArray(d.habits)) setHabits(d.habits);
        if (Number.isInteger(d.day)) setDay(d.day);
        if (typeof d.time === 'string') setTime(d.time);
        if (typeof d.enabled === 'boolean') setEnabled(d.enabled);
        if (d.screen && d.screen !== 'done' && (d.goals?.length || d.word)) setScreen(d.screen === 'goal' ? 'goals' : d.screen);
      }
    } catch { /* ignore a corrupt draft */ }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated || screen === 'done') return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ screen, word, goals, habits, day, time, enabled })); } catch { /* private mode */ }
  }, [hydrated, screen, word, goals, habits, day, time, enabled]);

  // On every new screen: back to the top, and put the screen reader on the heading.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    heading.current?.focus({ preventScroll: true });
  }, [screen, editing]);

  const go = (s: Screen) => { setError(''); setScreen(s); };
  const step = STEP_OF[screen];

  // ---------- goals ----------
  const setField = (patch: Partial<Goal>) => setDraft(d => ({ ...d, ...patch }));
  const pickArea = (area: LifeAreaId) => setDraft(d => (d.area === area ? d : { ...blankGoal(), area }));
  const pickIdea = (i: number) => {
    const p = GOAL_PRESETS[draft.area as LifeAreaId][i];
    setField({ idea: p.title, title: p.title, metric: p.metric, unit: p.unit, start: String(p.start), target: String(p.target) });
  };
  const startGoal = (index: number | null) => { setError(''); setShowWhy(false); setEditing(index); setDraft(index === null ? blankGoal() : goals[index]); setScreen('goal'); };

  function saveGoal() {
    const g = draft;
    if (!g.area) return setError('Pick the part of your life this goal is about.');
    if (!g.idea) return setError('Tap an idea below, or choose “Something else” to write your own.');
    if (!g.title.trim()) return setError('Give your goal a name, for example “Build an emergency fund”.');
    if (!g.metric.trim()) return setError('What will you count? For example “Amount saved” or “Books read”.');
    if (Number.isNaN(parseNumber(g.start))) return setError('Where are you today? Enter a number (0 is fine).');
    if (Number.isNaN(parseNumber(g.target))) return setError('Where do you want to get to? Enter a number.');
    if (parseNumber(g.start) === parseNumber(g.target)) return setError('Your target should be different from where you are today.');
    setGoals(list => (editing === null ? [...list, g] : list.map((x, i) => (i === editing ? g : x))));
    go('goals');
  }

  // ---------- habits ----------
  const hasHabit = (name: string) => habits.some(h => h.name === name);
  const toggleIdea = (i: number) => {
    const idea = HABIT_IDEAS[i];
    setError('');
    if (hasHabit(idea.name)) return setHabits(h => h.filter(x => x.name !== idea.name));
    if (habits.length >= 3) return setError('Three habits is plenty to start. Remove one to swap it.');
    setHabits(h => [...h, { name: idea.name, tiny: idea.tiny, area: idea.area }]);
  };
  const addCustomHabit = () => {
    const name = customHabit.trim();
    if (!name) return;
    if (habits.length >= 3) return setError('Three habits is plenty to start. Remove one to swap it.');
    if (!hasHabit(name)) setHabits(h => [...h, { name, tiny: '', area: '' }]);
    setCustomHabit(''); setError('');
  };

  // ---------- finish ----------
  function submit() {
    setError('');
    start(async () => {
      const res = await completeOnboardingAction({
        word,
        reminder: { day, time, timezone, enabled },
        goals: goals.map(g => ({ title: g.title, area: g.area, metric: g.metric, unit: g.unit, why: g.why, start: parseNumber(g.start), target: parseNumber(g.target) })),
        habits: habits.map(h => {
          const link = h.area ? goals.findIndex(g => g.area === h.area) : -1; // link a habit to the goal in the same part of life
          return { name: h.name, tiny: h.tiny, goal: link >= 0 ? link + 1 : null };
        }),
      });
      if (res.ok) { try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } go('done'); }
      else setError(res.error);
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (screen === 'welcome') return go('word');
    if (screen === 'word') {
      if (!word.trim()) return setError('Pick a word below, or type your own. One word is enough.');
      return startGoalOrSummary();
    }
    if (screen === 'goal') return saveGoal();
    if (screen === 'goals') return go('habits');
    if (screen === 'habits') return go('reminder');
    if (screen === 'reminder') return submit();
  }
  function startGoalOrSummary() { goals.length ? go('goals') : startGoal(null); }
  function back() {
    setError('');
    if (screen === 'word') return go('welcome');
    if (screen === 'goal') return goals.length ? go('goals') : go('word');
    if (screen === 'goals') return go('word');
    if (screen === 'habits') return go('goals');
    if (screen === 'reminder') return go('habits');
  }

  const zoneCity = timezone.split('/').pop()?.replace(/_/g, ' ') ?? timezone;
  const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const areaLabel = (id: string) => LIFE_AREAS.find(a => a.id === id)?.label ?? '';
  const draftStart = parseNumber(draft.start), draftTarget = parseNumber(draft.target);
  const showDetails = !!draft.area && !!draft.idea;

  // ---------- render ----------
  if (screen === 'done') return <Done first={first} word={word} goals={goals} habits={habits} day={day} time={clock(time)} zone={zoneCity} enabled={enabled} canDownload={canDownload} />;

  return (
    <div className="ob">
      <div className="ob__top">
        <p className="ob__count" aria-live="polite">{step ? `Step ${step} of 4 · ${MINUTES_LEFT[screen]}` : MINUTES_LEFT[screen]}</p>
        <Link href="/2027/dashboard" className="ob__exit">Finish later</Link>
      </div>
      <div className="ob__bar" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={step ?? 0} aria-label="Setup progress"><i style={{ width: `${((step ?? 0) / 4) * 100}%` }} /></div>

      <form className="ob__card" onSubmit={onSubmit} noValidate>
        {screen === 'welcome' && (
          <>
            <p className="ob__emoji" aria-hidden="true">👋</p>
            <h1 ref={heading} tabIndex={-1}>{first ? `Hi ${first}, let’s make 2027 yours.` : 'Let’s make 2027 yours.'}</h1>
            <p className="ob__lede">Four quick questions and your dashboard is ready. There are no wrong answers, and you can change anything later.</p>
            <ol className="ob__list">
              <li><b>1</b><span>Pick <strong>one word</strong> for your year</span></li>
              <li><b>2</b><span>Choose up to <strong>3 goals</strong> that matter most</span></li>
              <li><b>3</b><span>Add <strong>small habits</strong> that help</span></li>
              <li><b>4</b><span>Set a <strong>weekly nudge</strong> so you stay on track</span></li>
            </ol>
          </>
        )}

        {screen === 'word' && (
          <>
            <h1 ref={heading} tabIndex={-1}>What one word do you want 2027 to be about?</h1>
            <p className="ob__lede">It will sit at the top of your dashboard, as a reminder of who you’re becoming. Tap one, or type your own.</p>
            <div className="ob__chips" role="group" aria-label="Word ideas">
              {WORD_IDEAS.map(w => <button key={w} type="button" className="ob-chip" aria-pressed={word === w} onClick={() => { setWord(w); setError(''); }}>{w}</button>)}
            </div>
            <label className="ob__field">Or write your own
              <input value={word} onChange={e => { setWord(e.target.value); setError(''); }} maxLength={40} placeholder="For example: Courage" autoComplete="off" />
            </label>
            {word.trim() && <p className="ob__cheer" role="status">Love it. “{word.trim()}” is going to look great on your dashboard.</p>}
          </>
        )}

        {screen === 'goal' && (
          <>
            <p className="ob__eyebrow">{editing === null ? `Goal ${goals.length + 1} of up to 3` : `Editing goal ${editing + 1}`}</p>
            <h1 ref={heading} tabIndex={-1}>{goals.length === 0 && editing === null ? 'What is one thing you want to achieve this year?' : 'What else do you want to achieve?'}</h1>
            <p className="ob__lede">Start with the part of life it belongs to.</p>
            <div className="ob__areas" role="group" aria-label="Part of life">
              {LIFE_AREAS.map(a => (
                <button key={a.id} type="button" className="ob-area" aria-pressed={draft.area === a.id} onClick={() => { pickArea(a.id); setError(''); }}>
                  <span aria-hidden="true">{AREA_CARDS[a.id].icon}</span>
                  <strong>{a.label}</strong>
                  <small>{AREA_CARDS[a.id].hint}</small>
                </button>
              ))}
            </div>

            {draft.area && (
              <>
                <h2 className="ob__sub">Tap an idea, or write your own</h2>
                <div className="ob__chips" role="group" aria-label="Goal ideas">
                  {GOAL_PRESETS[draft.area].map((p, i) => <button key={p.title} type="button" className="ob-chip" aria-pressed={draft.idea === p.title} onClick={() => { pickIdea(i); setError(''); }}>{p.title}</button>)}
                  <button type="button" className="ob-chip ob-chip--ghost" aria-pressed={draft.idea === 'custom'} onClick={() => { setDraft(d => ({ ...blankGoal(), area: d.area, idea: 'custom' })); setError(''); }}>Something else</button>
                </div>
              </>
            )}

            {showDetails && (
              <div className="ob__details">
                <label className="ob__field">Your goal
                  <input value={draft.title} onChange={e => setField({ title: e.target.value })} maxLength={140} placeholder="For example: Build an emergency fund" autoComplete="off" />
                </label>
                <label className="ob__field">What will you count to track it?
                  <input value={draft.metric} onChange={e => setField({ metric: e.target.value })} maxLength={80} placeholder="For example: Amount saved" autoComplete="off" />
                  <small>You’ll update this number once a week. Seeing it move is the best motivation.</small>
                </label>
                <div className="ob__pair">
                  <label className="ob__field">Where are you today?
                    <input value={draft.start} onChange={e => setField({ start: e.target.value })} inputMode="decimal" placeholder="0" autoComplete="off" />
                  </label>
                  <label className="ob__field">Where do you want to be by December?
                    <input value={draft.target} onChange={e => setField({ target: e.target.value })} inputMode="decimal" placeholder="500000" autoComplete="off" />
                  </label>
                </div>
                <div className="ob__field">
                  <span>Measured in <em>(optional)</em></span>
                  <div className="ob__chips ob__chips--tight" role="group" aria-label="Units">
                    {UNIT_IDEAS.map(u => <button key={u} type="button" className="ob-chip ob-chip--small" aria-pressed={draft.unit === u} onClick={() => setField({ unit: draft.unit === u ? '' : u })}>{u}</button>)}
                    <input className="ob__unit" value={UNIT_IDEAS.includes(draft.unit) ? '' : draft.unit} onChange={e => setField({ unit: e.target.value })} maxLength={24} placeholder="or type your own" aria-label="Type your own unit" />
                  </div>
                </div>

                {!Number.isNaN(draftStart) && !Number.isNaN(draftTarget) && draftStart !== draftTarget && (
                  <div className="ob__preview" aria-live="polite">
                    <p>Your goal on the dashboard</p>
                    <div className="ob__previewbar"><i /></div>
                    <div className="ob__previewnums"><span>{formatValue(draftStart, draft.unit)}</span><span>{draftTarget < draftStart ? 'bring it down to' : 'grow it to'}</span><strong>{formatValue(draftTarget, draft.unit)}</strong></div>
                  </div>
                )}

                {showWhy
                  ? <label className="ob__field">Why does this matter to you? <em>(optional)</em>
                      <textarea value={draft.why} onChange={e => setField({ why: e.target.value })} maxLength={500} placeholder="This is what you’ll read on the hard weeks." />
                    </label>
                  : <button type="button" className="ob__link" onClick={() => setShowWhy(true)}>+ Add why it matters (helps on hard weeks)</button>}
              </div>
            )}
          </>
        )}

        {screen === 'goals' && (
          <>
            <p className="ob__emoji" aria-hidden="true">{goals.length >= 3 ? '🎯' : '✅'}</p>
            <h1 ref={heading} tabIndex={-1}>{goals.length >= 3 ? 'Your Big 3 is set.' : goals.length === 1 ? 'Nice. Your first goal is set.' : `Nice. ${goals.length} goals set.`}</h1>
            <p className="ob__lede">{goals.length >= 3 ? 'Three clear goals is a strong start.' : 'Most people choose three, but one is a perfectly good start. You can always add more later in Settings.'}</p>
            <ul className="ob__goals">
              {goals.map((g, i) => (
                <li key={i} className="ob-goal">
                  <div>
                    <span className="ob-goal__area">{AREA_CARDS[g.area as LifeAreaId]?.icon} {areaLabel(g.area)}</span>
                    <strong>{g.title}</strong>
                    <small>{formatValue(parseNumber(g.start), g.unit)} → {formatValue(parseNumber(g.target), g.unit)}</small>
                  </div>
                  <div className="ob-goal__actions">
                    <button type="button" className="ob__link" onClick={() => startGoal(i)}>Edit</button>
                    {goals.length > 1 && <button type="button" className="ob__link ob__link--danger" onClick={() => setGoals(l => l.filter((_, j) => j !== i))}>Remove</button>}
                  </div>
                </li>
              ))}
            </ul>
            {goals.length < 3 && <button type="button" className="pb-btn ob__add" onClick={() => startGoal(null)}>+ Add goal {goals.length + 1}</button>}
          </>
        )}

        {screen === 'habits' && (
          <>
            <h1 ref={heading} tabIndex={-1}>What small habits will help you get there?</h1>
            <p className="ob__lede">Pick up to three. Each one comes with a <strong>tiny version</strong> for bad days, so you never break the chain. This step is optional.</p>
            <div className="ob__chips" role="group" aria-label="Habit ideas">
              {HABIT_IDEAS.map((h, i) => <button key={h.name} type="button" className="ob-chip" aria-pressed={hasHabit(h.name)} onClick={() => toggleIdea(i)}>{h.name}</button>)}
            </div>
            <div className="ob__addrow">
              <input value={customHabit} onChange={e => setCustomHabit(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomHabit(); } }} maxLength={80} placeholder="Or write your own habit" aria-label="Write your own habit" autoComplete="off" />
              <button type="button" className="pb-btn pb-btn--sm" onClick={addCustomHabit} disabled={!customHabit.trim()}>Add</button>
            </div>
            {habits.length > 0 && (
              <ul className="ob__habits">
                {habits.map((h, i) => (
                  <li key={h.name} className="ob-habit">
                    <div className="ob-habit__head"><strong>{h.name}</strong><button type="button" className="ob__link ob__link--danger" onClick={() => setHabits(l => l.filter((_, j) => j !== i))}>Remove</button></div>
                    <label className="ob__field">On a hard day, I’ll just…
                      <input value={h.tiny} onChange={e => setHabits(l => l.map((x, j) => (j === i ? { ...x, tiny: e.target.value } : x)))} maxLength={140} placeholder="Do the smallest version" autoComplete="off" />
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {screen === 'reminder' && (
          <>
            <h1 ref={heading} tabIndex={-1}>When should we nudge you each week?</h1>
            <p className="ob__lede">A 15-minute weekly check-in is what turns plans into progress. Pick a day and time that feels easy.</p>
            <h2 className="ob__sub">Which day?</h2>
            <div className="ob__chips" role="group" aria-label="Day of the week">
              {DAYS.map((d, i) => <button key={d} type="button" className="ob-chip" aria-pressed={day === i} onClick={() => setDay(i)}>{d}</button>)}
            </div>
            <h2 className="ob__sub">What time?</h2>
            <div className="ob__chips" role="group" aria-label="Time of day">
              {REMINDER_TIMES.map(t => <button key={t.time} type="button" className="ob-chip" aria-pressed={time === t.time} onClick={() => setTime(t.time)}>{t.label} <small>{t.note}</small></button>)}
            </div>
            <label className="ob__field ob__field--inline">Or choose a time
              <input type="time" value={time} onChange={e => setTime(e.target.value)} />
            </label>
            <p className="ob__zone">Your time zone: <strong>{zoneCity}</strong>{' '}
              <button type="button" className="ob__link" onClick={() => setShowZone(s => !s)}>{showZone ? 'Done' : 'Change'}</button>
            </p>
            {showZone && <select className="ob__select" value={timezone} onChange={e => setTimezone(e.target.value)} aria-label="Time zone">{zones.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select>}
            <label className="ob__switch">
              <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
              <span className="ob__track" aria-hidden="true"><i /></span>
              <span>Email me a friendly reminder on <strong>{DAYS[day]}s at {clock(time)}</strong>. You can change or turn this off any time in Settings.</span>
            </label>
          </>
        )}

        {error && <p className="ob__error" role="alert">{error}</p>}

        <div className="ob__actions">
          {screen !== 'welcome' && <button type="button" className="pb-btn" onClick={back} disabled={pending}>Back</button>}
          <button type="submit" className="pb-btn pb-btn--primary" disabled={pending}>
            {screen === 'welcome' ? 'Let’s go' : screen === 'reminder' ? (pending ? 'Saving…' : 'Finish setup') : screen === 'goal' ? (showDetails ? 'Save this goal' : 'Continue') : screen === 'habits' && habits.length === 0 ? 'Skip for now' : 'Continue'}
          </button>
        </div>
      </form>

      {screen === 'welcome' && canDownload && (
        <p className="ob__side">Want your PDF first? <a href="/2027/api/my-playbook" download>Download my Playbook</a>. Setup can wait.</p>
      )}
      {screen !== 'welcome' && <p className="ob__side">Your answers are saved on this device as you go.</p>}
    </div>
  );
}

function Done({ first, word, goals, habits, day, time, zone, enabled, canDownload }: { first: string; word: string; goals: Goal[]; habits: Habit[]; day: number; time: string; zone: string; enabled: boolean; canDownload: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { window.scrollTo({ top: 0 }); ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="ob ob--done">
      <div className="ob__confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.12}s`, background: ['#d97757', '#c79a4b', '#55704a', '#4a5f73', '#7a556a'][i % 5] }} />)}</div>
      <div className="ob__card ob__card--done">
        <p className="ob__emoji" aria-hidden="true">🎉</p>
        <h1 ref={ref} tabIndex={-1}>{first ? `You’re all set, ${first}!` : 'You’re all set!'}</h1>
        <p className="ob__lede">The hardest part is done. Here’s the year you just set up. There’s nothing to catch up on: you start this week.</p>
        <div className="ob__recap">
          <div><small>Your word</small><strong className="ob__word">{word}</strong></div>
          <div><small>Your Big {goals.length === 3 ? '3' : 'goals'}</small>
            <ul>{goals.map((g, i) => <li key={i}>{g.title}<span> {formatValue(parseNumber(g.start), g.unit)} → {formatValue(parseNumber(g.target), g.unit)}</span></li>)}</ul>
          </div>
          {habits.length > 0 && <div><small>Your habits</small><ul>{habits.map(h => <li key={h.name}>{h.name}</li>)}</ul></div>}
          <div><small>Your weekly check-in</small><strong>{enabled ? `${DAYS[day]}s at ${time} (${zone})` : 'No reminders. You can turn them on in Settings.'}</strong></div>
        </div>
        <div className="ob__actions ob__actions--done">
          <Link href="/2027/dashboard" className="pb-btn pb-btn--primary">Go to my dashboard</Link>
          {canDownload && <a href="/2027/api/my-playbook" className="pb-btn" download>Download my Playbook</a>}
        </div>
      </div>
    </div>
  );
}
