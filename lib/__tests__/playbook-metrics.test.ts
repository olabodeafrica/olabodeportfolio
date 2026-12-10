import { describe, expect, it } from 'vitest';
import { goalProgress, habitStreak, latestValue, needsFreshStart, sparkSeries, weekdayOf } from '../playbook/metrics';
import { validateOnboarding } from '../playbook/onboarding';

describe('goalProgress', () => {
  it('is (latest - start) / (target - start)', () => expect(goalProgress(0, 100, 25)).toBe(0.25));
  it('clamps to 0..1', () => {
    expect(goalProgress(0, 100, -5)).toBe(0);
    expect(goalProgress(0, 100, 250)).toBe(1);
  });
  it('works for goals that go down (e.g. weight, debt)', () => {
    expect(goalProgress(90, 80, 85)).toBe(0.5);
    expect(goalProgress(90, 80, 95)).toBe(0);
  });
  it('handles start === target', () => {
    expect(goalProgress(5, 5, 5)).toBe(1);
    expect(goalProgress(5, 5, 4)).toBe(0);
  });
});

describe('values', () => {
  const vals = [{ week_no: 3, value: 30 }, { week_no: 1, value: 10 }];
  it('latest is the highest week, or start when empty', () => {
    expect(latestValue(0, vals)).toBe(30);
    expect(latestValue(7, [])).toBe(7);
  });
  it('sparkline starts at the start value in week order', () => expect(sparkSeries(0, vals)).toEqual([0, 10, 30]));
});

describe('habitStreak (one miss a week is forgiven)', () => {
  // Build done-dates from a pattern, most recent day first. today = 2027-03-10.
  const today = '2027-03-10';
  const from = (pattern: string) => {
    const out: string[] = [];
    [...pattern].forEach((c, i) => {
      if (c === 'D') out.push(new Date(Date.UTC(2027, 2, 10 - i)).toISOString().slice(0, 10));
    });
    return out;
  };
  it('counts consecutive days', () => expect(habitStreak(from('DDDDD'), today)).toBe(5));
  it('no logs → 0', () => expect(habitStreak([], today)).toBe(0));
  it('today not yet ticked is not a miss', () => expect(habitStreak(from('.DDDD'), today)).toBe(4));
  it('forgives a single miss', () => expect(habitStreak(from('DD.DDD'), today)).toBe(5));
  it('resets at the second miss inside 7 days', () => expect(habitStreak(from('DD.D.DD'), today)).toBe(3));
  it('two misses more than a week apart are both forgiven', () => expect(habitStreak(from('DD.DDDDDDDDD.DD'), today)).toBe(13));
  it('does not count days before the first log as misses', () => expect(habitStreak(from('DDD'), today)).toBe(3));
});

describe('needsFreshStart', () => {
  it('shows after 2+ weeks without a check-in', () => {
    expect(needsFreshStart({ currentWeek: 12, lastCheckinWeek: 10, onboardedAt: null })).toBe(true);
    expect(needsFreshStart({ currentWeek: 12, lastCheckinWeek: 11, onboardedAt: null })).toBe(false);
  });
  it('a brand-new user (never checked in) is measured from onboarding', () => {
    expect(needsFreshStart({ currentWeek: 11, lastCheckinWeek: null, onboardedAt: '2027-03-15T10:00:00Z' })).toBe(false);
    expect(needsFreshStart({ currentWeek: 14, lastCheckinWeek: null, onboardedAt: '2027-03-15T10:00:00Z' })).toBe(true);
  });
});

it('weekdayOf', () => {
  expect(weekdayOf('2027-01-03')).toBe(0); // Sunday
  expect(weekdayOf('2027-01-04')).toBe(1); // Monday
});

describe('validateOnboarding', () => {
  const goal = { title: 'Save', area: 'money', metric: 'Savings', start: '0', target: 1000000, unit: '₦', why: '' };
  const base = { word: 'Build', goals: [goal], habits: [{ name: 'Walk', goal: 1, tiny: '2 min' }, { name: '', goal: null, tiny: '' }], reminder: { day: 0, time: '18:00', timezone: 'Africa/Lagos', enabled: true } };
  it('accepts a valid payload, coercing numbers and dropping blank habits', () => {
    const r = validateOnboarding(base);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.value.goals[0].start).toBe(0); expect(r.value.habits).toHaveLength(1); }
  });
  it.each([
    ['no word', { ...base, word: ' ' }],
    ['no goals', { ...base, goals: [] }],
    ['bad area', { ...base, goals: [{ ...goal, area: 'x' }] }],
    ['NaN target', { ...base, goals: [{ ...goal, target: 'abc' }] }],
    ['bad day', { ...base, reminder: { ...base.reminder, day: 9 } }],
    ['bad time', { ...base, reminder: { ...base.reminder, time: '25:00' } }],
    ['bad zone', { ...base, reminder: { ...base.reminder, timezone: 'Mars/Base' } }],
  ])('rejects %s', (_n, payload) => expect(validateOnboarding(payload).ok).toBe(false));
  it('keeps at most 3 goals and ignores a habit linked to a goal that does not exist', () => {
    const r = validateOnboarding({ ...base, goals: [goal, goal, goal, goal], habits: [{ name: 'x', goal: 3, tiny: '' }, { name: 'y', goal: 9, tiny: '' }] });
    expect(r.ok && r.value.goals).toHaveLength(3);
    expect(r.ok && r.value.habits.map(h => h.goal)).toEqual([3, null]);
  });
});
