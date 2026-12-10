export type CheckinInput = {
  oneThing: string; energy: number | null; earned: number | null; spent: number | null; saved: number | null;
  wins: string; lesson: string;
  moves: { goalId: string; move: string; done: boolean; value: number | null }[];
};

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** Blank → null (not provided); a non-numeric string → NaN (invalid). */
function num(v: unknown): number | null {
  if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

/** Validate a (possibly partial) check-in draft. Only goals the user actually owns (goalIds) are accepted. */
export function validateCheckin(raw: unknown, goalIds: string[]): { ok: true; value: CheckinInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Something went wrong.' };
  const r = raw as Record<string, unknown>;

  const energy = num(r.energy);
  if (energy !== null && (!Number.isInteger(energy) || energy < 1 || energy > 5)) return { ok: false, error: 'Energy must be 1 to 5.' };

  const earned = num(r.earned), spent = num(r.spent), saved = num(r.saved);
  for (const [label, v] of [['Earned', earned], ['Spent', spent], ['Saved', saved]] as const) {
    if (v !== null && Number.isNaN(v)) return { ok: false, error: `${label} must be a number.` };
  }
  if ((earned !== null && earned < 0) || (spent !== null && spent < 0)) return { ok: false, error: 'Earned and spent cannot be negative.' };
  for (const v of [earned, spent, saved]) if (v !== null && Math.abs(v) > 1e12) return { ok: false, error: 'That amount is too large.' };

  const moves: CheckinInput['moves'] = [];
  for (const m of Array.isArray(r.moves) ? r.moves : []) {
    const o = (m ?? {}) as Record<string, unknown>;
    const goalId = typeof o.goalId === 'string' ? o.goalId : '';
    if (!goalIds.includes(goalId)) continue;
    const value = num(o.value);
    if (value !== null && (Number.isNaN(value) || Math.abs(value) > 1e12)) return { ok: false, error: 'New goal values must be numbers.' };
    moves.push({ goalId, move: text(o.move, 300), done: o.done === true, value });
  }

  return {
    ok: true,
    value: {
      oneThing: text(r.oneThing, 300), energy: energy === null ? null : (energy as number),
      earned: earned as number | null, spent: spent as number | null, saved: saved as number | null,
      wins: text(r.wins, 2000), lesson: text(r.lesson, 2000), moves,
    },
  };
}
