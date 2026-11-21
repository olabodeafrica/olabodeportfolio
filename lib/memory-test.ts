// Pure logic for the Memory Test: word selection, matching and serial-position scoring.

export const WORD_POOL = [
  'bridge', 'candle', 'marble', 'forest', 'hammer', 'silver', 'pencil', 'garden', 'thunder', 'mirror',
  'copper', 'blanket', 'village', 'rocket', 'feather', 'ladder', 'anchor', 'orange', 'whistle', 'canvas',
  'harbor', 'pillow', 'violin', 'saddle', 'lantern', 'meadow', 'compass', 'basket', 'pepper', 'cactus',
];

export const WORD_COUNT = 15;
export const WORD_MS = 1500;

/** Pick `count` distinct random words, in random order. */
export function pickWords(count = WORD_COUNT, rng: () => number = Math.random): string[] {
  const pool = [...WORD_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** Split free text into lowercase candidate words. */
export function parseAnswer(text: string): string[] {
  return text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
}

function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}

/** Which positions (0-based) of `words` did the user recall? Tolerates one typo on longer words. */
export function scoreRecall(words: string[], answer: string): boolean[] {
  const typed = parseAnswer(answer);
  return words.map(w => typed.some(t => t === w || (w.length >= 5 && t.length >= 5 && withinOneEdit(t, w))));
}

export interface PositionSummary {
  start: number;
  middle: number;
  end: number;
  total: number;
  startMax: number;
  middleMax: number;
  endMax: number;
}

/** Group recall into the first 3, last 3 and middle positions. */
export function summarise(recalled: boolean[], edge = 3): PositionSummary {
  const n = recalled.length;
  const count = (from: number, to: number) => recalled.slice(from, to).filter(Boolean).length;
  return {
    start: count(0, edge),
    middle: count(edge, n - edge),
    end: count(n - edge, n),
    total: count(0, n),
    startMax: edge,
    middleMax: n - edge * 2,
    endMax: edge,
  };
}

/** One plain-English line describing the user's pattern. */
export function describePattern(s: PositionSummary): string {
  if (s.total === 0) return 'You did not recall any words this time, so there is no pattern to read. Try again and type what you remember.';
  const edgeRate = (s.start + s.end) / (s.startMax + s.endMax);
  const midRate = s.middle / s.middleMax;
  if (edgeRate > midRate + 0.15) {
    return `You recalled ${s.start + s.end} of ${s.startMax + s.endMax} words from the start and end, but only ${s.middle} of ${s.middleMax} from the middle. That is the primacy-recency effect.`;
  }
  if (midRate > edgeRate + 0.15) {
    return `Unusually, you recalled more from the middle (${s.middle} of ${s.middleMax}) than from the edges. Individual results vary, but across many people the edges win.`;
  }
  return `Your recall was fairly even across the list (${s.start} start, ${s.middle} middle, ${s.end} end). One run is a small sample, so try again and compare.`;
}
