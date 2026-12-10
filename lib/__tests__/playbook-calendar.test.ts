import { describe, expect, it } from 'vitest';
import {
  currentWeek, describeWeek, isReviewWeek, positionOfDate, sprintOfWeek, todayInZone,
  weekDays, weekEnd, weekLabel, weekOfDate, weekStart,
} from '../playbook-calendar';

describe('weekOfDate (spec boundary dates)', () => {
  it('28 Dec 2026 is Kickoff week 0', () => expect(weekOfDate('2026-12-28')).toBe(0));
  it('3 Jan 2027 is still week 0', () => expect(weekOfDate('2027-01-03')).toBe(0));
  it('4 Jan 2027 is week 1', () => expect(weekOfDate('2027-01-04')).toBe(1));
  it('4 Apr 2027 (Sunday) is week 13, Sprint 1 review week', () => {
    expect(positionOfDate('2027-04-04')).toMatchObject({ week: 13, sprint: 1, weekInSprint: 13, isReviewWeek: true });
  });
  it('5 Apr 2027 starts week 14, Sprint 2', () => {
    expect(positionOfDate('2027-04-05')).toMatchObject({ week: 14, sprint: 2, weekInSprint: 1, isReviewWeek: false });
  });
  it('2 Jan 2028 is week 52, Sprint 4 review week', () => {
    expect(positionOfDate('2028-01-02')).toMatchObject({ week: 52, sprint: 4, isReviewWeek: true });
  });
  it('is null outside the Playbook year', () => {
    expect(weekOfDate('2026-12-27')).toBeNull();
    expect(weekOfDate('2028-01-03')).toBeNull();
  });
  it('accepts Date objects', () => expect(weekOfDate(new Date(Date.UTC(2027, 0, 4)))).toBe(1));
});

describe('weekStart / weekEnd / weekDays', () => {
  it('week 0 is 28 Dec 2026 – 3 Jan 2027', () => {
    expect(weekStart(0)).toBe('2026-12-28');
    expect(weekEnd(0)).toBe('2027-01-03');
  });
  it('week 1 starts Mon 4 Jan 2027', () => expect(weekStart(1)).toBe('2027-01-04'));
  it('week 52 is 27 Dec 2027 – 2 Jan 2028', () => {
    expect(weekStart(52)).toBe('2027-12-27');
    expect(weekEnd(52)).toBe('2028-01-02');
  });
  it('week n starts 4 Jan + 7(n-1) days and every week starts on a Monday', () => {
    for (let n = 0; n <= 52; n++) {
      expect(new Date(weekStart(n) + 'T00:00:00Z').getUTCDay()).toBe(1);
      expect(weekOfDate(weekStart(n))).toBe(n);
      expect(weekOfDate(weekEnd(n))).toBe(n);
      expect(weekDays(n)).toHaveLength(7);
    }
  });
  it('rejects invalid weeks', () => {
    expect(() => weekStart(-1)).toThrow(RangeError);
    expect(() => weekStart(53)).toThrow(RangeError);
    expect(() => weekStart(1.5)).toThrow(RangeError);
  });
});

describe('sprints', () => {
  it('maps week ranges to sprints', () => {
    expect(sprintOfWeek(0)).toBeNull();
    expect([1, 13].map(sprintOfWeek)).toEqual([1, 1]);
    expect([14, 26].map(sprintOfWeek)).toEqual([2, 2]);
    expect([27, 39].map(sprintOfWeek)).toEqual([3, 3]);
    expect([40, 52].map(sprintOfWeek)).toEqual([4, 4]);
  });
  it('review weeks are exactly 13, 26, 39, 52', () => {
    const reviews = Array.from({ length: 53 }, (_, n) => n).filter(isReviewWeek);
    expect(reviews).toEqual([13, 26, 39, 52]);
  });
  it('describes kickoff', () => expect(describeWeek(0).phase).toBe('kickoff'));
  it('labels', () => {
    expect(weekLabel(0)).toBe('Kickoff week');
    expect(weekLabel(12)).toBe('Week 12 · Sprint 1 · week 12 of 13');
    expect(weekLabel(13)).toContain('Review & reset');
  });
});

describe('currentWeek clamps to the Playbook year', () => {
  it('before: 0', () => expect(currentWeek('2026-06-01')).toBe(0));
  it('after: 52', () => expect(currentWeek('2028-06-01')).toBe(52));
  it('inside: the real week', () => expect(currentWeek('2027-03-21')).toBe(11));
});

describe('todayInZone', () => {
  it('uses the zone, not UTC', () => {
    const now = new Date('2027-01-03T23:30:00Z'); // 00:30 on 4 Jan in Lagos (UTC+1)
    expect(todayInZone('Africa/Lagos', now)).toBe('2027-01-04');
    expect(todayInZone('UTC', now)).toBe('2027-01-03');
  });
});
