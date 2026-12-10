import { describe, expect, it } from 'vitest';
import { validateCheckin } from '../playbook/checkin';

const G = ['g1', 'g2'];
describe('validateCheckin', () => {
  it('accepts an empty draft (autosave of a half-filled form)', () => {
    const r = validateCheckin({}, G);
    expect(r.ok && r.value).toMatchObject({ oneThing: '', energy: null, earned: null, moves: [] });
  });
  it('parses money with commas and blank → null', () => {
    const r = validateCheckin({ earned: '1,500,000', spent: '', saved: '-200' }, G);
    expect(r.ok && [r.value.earned, r.value.spent, r.value.saved]).toEqual([1500000, null, -200]);
  });
  it.each([
    ['energy 0', { energy: 0 }], ['energy 6', { energy: 6 }], ['energy 2.5', { energy: 2.5 }],
    ['negative earned', { earned: -1 }], ['text spent', { spent: 'lots' }], ['huge saved', { saved: 1e15 }],
    ['bad goal value', { moves: [{ goalId: 'g1', value: 'x' }] }],
  ])('rejects %s', (_n, p) => expect(validateCheckin(p, G).ok).toBe(false));
  it('ignores moves for goals the user does not own', () => {
    const r = validateCheckin({ moves: [{ goalId: 'g1', move: 'a', done: true, value: '5' }, { goalId: 'someone-elses', move: 'b' }] }, G);
    expect(r.ok && r.value.moves).toEqual([{ goalId: 'g1', move: 'a', done: true, value: 5 }]);
  });
  it('trims and truncates text', () => {
    const r = validateCheckin({ oneThing: '  hi  ', wins: 'x'.repeat(5000) }, G);
    expect(r.ok && r.value.oneThing).toBe('hi');
    expect(r.ok && r.value.wins).toHaveLength(2000);
  });
});
