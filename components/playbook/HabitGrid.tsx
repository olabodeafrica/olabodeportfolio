'use client';
import { useState } from 'react';
import { toggleHabitAction } from '@/app/2027/(app)/dashboard/actions';
import { habitStreak } from '@/lib/playbook/metrics';

type Habit = { id: string; name: string; tiny: string | null };
const LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function HabitGrid({ habits, days, today, initial }: { habits: Habit[]; days: string[]; today: string; initial: Record<string, string[]> }) {
  const [done, setDone] = useState<Record<string, Set<string>>>(() => Object.fromEntries(habits.map(h => [h.id, new Set(initial[h.id] ?? [])])));
  const [failed, setFailed] = useState(false);

  async function toggle(habitId: string, date: string) {
    const was = done[habitId].has(date);
    const flip = (on: boolean) => setDone(d => {
      const s = new Set(d[habitId]);
      if (on) s.add(date); else s.delete(date);
      return { ...d, [habitId]: s };
    });
    setFailed(false);
    flip(!was); // optimistic: the tap feels instant
    const res = await toggleHabitAction(habitId, date, !was);
    if (!res.ok) { flip(was); setFailed(true); }
  }

  if (!habits.length) return <p className="pb-fine">No habits set up yet. You can add them in Settings.</p>;
  return (
    <div className="pb-habits">
      {failed && <p className="pb-error" role="alert">That did not save. Check your connection and try again.</p>}
      {habits.map(h => {
        const streak = habitStreak(done[h.id], today);
        return (
          <div key={h.id} className="pb-habit">
            <div className="pb-habit__head">
              <strong>{h.name}</strong>
              <span className="pb-streak" aria-label={`Streak: ${streak} days`}>{streak > 0 ? `${streak}-day streak` : 'Start today'}</span>
            </div>
            {h.tiny && <p className="pb-fine">Tiny version: {h.tiny}</p>}
            <div className="pb-days" role="group" aria-label={`${h.name}, this week`}>
              {days.map((d, i) => {
                const on = done[h.id].has(d);
                const future = d > today;
                return (
                  <button
                    key={d} type="button" disabled={future} aria-pressed={on}
                    aria-label={`${LABELS[i]} ${d}${on ? ', done' : ''}`}
                    className={`pb-day${on ? ' is-on' : ''}${d === today ? ' is-today' : ''}`}
                    onClick={() => toggle(h.id, d)}
                  >
                    <span>{LABELS[i]}</span>
                    <b aria-hidden="true">{on ? '✓' : ''}</b>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
