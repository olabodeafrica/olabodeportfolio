'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveCheckinAction } from '@/app/2027/(app)/week/[n]/actions';

export type CheckinInitial = {
  oneThing: string; energy: number | null; earned: string; spent: string; saved: string; wins: string; lesson: string; completed: boolean;
  moves: { goalId: string; title: string; metric: string; unit: string; latest: string; move: string; done: boolean; value: string }[];
};

export default function CheckinForm({ week, currency, initial, children }: { week: number; currency: string; initial: CheckinInitial; children: React.ReactNode }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const dirty = useRef(false);
  const seq = useRef(0);
  const set = (patch: Partial<CheckinInitial>) => { dirty.current = true; setStatus('idle'); setF(p => ({ ...p, ...patch })); };
  const setMove = (i: number, patch: Partial<CheckinInitial['moves'][number]>) => set({ moves: f.moves.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  const payload = (s: CheckinInitial) => ({
    oneThing: s.oneThing, energy: s.energy, earned: s.earned, spent: s.spent, saved: s.saved, wins: s.wins, lesson: s.lesson,
    moves: s.moves.map(m => ({ goalId: m.goalId, move: m.move, done: m.done, value: m.value })),
  });

  async function save(complete: boolean) {
    const mine = ++seq.current;
    setStatus('saving');
    const res = await saveCheckinAction(week, payload(f), complete);
    if (mine !== seq.current) return false; // a newer save is already in flight
    if (res.ok) { setStatus('saved'); dirty.current = false; return true; }
    setStatus('error'); setMessage(res.error); return false;
  }

  // Autosave 800ms after the last change.
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => { void save(false); }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  async function finish(e: React.FormEvent) {
    e.preventDefault();
    if (await save(true)) router.push('/2027/dashboard');
  }

  return (
    <form onSubmit={finish} className="pb-form pb-checkin" noValidate>
      <label>This week’s ONE thing
        <input value={f.oneThing} onChange={e => set({ oneThing: e.target.value })} maxLength={300} placeholder="If I only get one thing done…" />
      </label>

      {f.moves.length > 0 && (
        <fieldset className="pb-fieldset">
          <legend>Big 3 moves</legend>
          {f.moves.map((m, i) => (
            <div key={m.goalId} className="pb-move">
              <strong>{m.title}</strong>
              <label>My move this week
                <input value={m.move} onChange={e => setMove(i, { move: e.target.value })} maxLength={300} />
              </label>
              <label className="pb-check">
                <input type="checkbox" checked={m.done} onChange={e => setMove(i, { done: e.target.checked })} />
                <span>Done</span>
              </label>
              <label>New {m.metric.toLowerCase()} (optional{m.unit ? `, ${m.unit}` : ''})
                <input value={m.value} onChange={e => setMove(i, { value: e.target.value })} inputMode="decimal" placeholder={`Now: ${m.latest}`} />
              </label>
            </div>
          ))}
        </fieldset>
      )}

      <fieldset className="pb-fieldset">
        <legend>Habits</legend>
        {children}
      </fieldset>

      <fieldset className="pb-fieldset">
        <legend>Energy</legend>
        <div className="pb-energy" role="radiogroup" aria-label="Energy from 1 to 5">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" role="radio" aria-checked={f.energy === n} className={f.energy === n ? 'is-on' : ''} onClick={() => set({ energy: f.energy === n ? null : n })}>{n}</button>
          ))}
        </div>
        <p className="pb-fine">1 is running on empty, 5 is fully charged.</p>
      </fieldset>

      <fieldset className="pb-fieldset">
        <legend>Money ({currency})</legend>
        <div className="pb-row3 pb-money">
          <label>Earned<input value={f.earned} onChange={e => set({ earned: e.target.value })} inputMode="decimal" /></label>
          <label>Spent<input value={f.spent} onChange={e => set({ spent: e.target.value })} inputMode="decimal" /></label>
          <label>Saved<input value={f.saved} onChange={e => set({ saved: e.target.value })} inputMode="decimal" /></label>
        </div>
      </fieldset>

      <label>Wins &amp; gratitude
        <textarea value={f.wins} onChange={e => set({ wins: e.target.value })} maxLength={2000} />
      </label>
      <label>Lesson / what to adjust
        <textarea value={f.lesson} onChange={e => set({ lesson: e.target.value })} maxLength={2000} />
      </label>

      <div className="pb-savebar">
        <span role="status" aria-live="polite" className={status === 'error' ? 'is-error' : ''}>
          {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Draft saved' : status === 'error' ? message : f.completed ? 'Completed. Edits save automatically.' : 'Saves as you type'}
        </span>
        <button className="pb-btn pb-btn--primary" disabled={status === 'saving'}>{f.completed ? 'Save and go back' : 'Finish check-in'}</button>
      </div>
    </form>
  );
}
