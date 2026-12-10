import { describe, expect, it } from 'vitest';
import { buildReminderEmail, dueWeek, localMinutes, type ReminderProfile } from '../playbook/reminders';

const base: ReminderProfile = {
  id: 'u1', name: 'Ada', timezone: 'Africa/Lagos', reminder_day: 0, reminder_time: '18:00',
  reminder_consent: true, reminders_stopped_at: null, onboarded_at: '2027-01-02T10:00:00Z', unsubscribe_token: 'tok',
};
// Sunday 10 Jan 2027, Lagos is UTC+1 all year → 18:00 Lagos = 17:00Z
const at = (iso: string) => new Date(iso);

describe('dueWeek', () => {
  it('is due at the chosen time on the chosen day (user time zone)', () => expect(dueWeek(base, at('2027-01-10T17:00:00Z'))).toBe(1));
  it('is due in the 15-minute slot after it, and up to the lookback', () => {
    expect(dueWeek(base, at('2027-01-10T17:14:00Z'))).toBe(1);
    expect(dueWeek(base, at('2027-01-10T17:59:00Z'))).toBe(1);
  });
  it('is not due before the time or after the window', () => {
    expect(dueWeek(base, at('2027-01-10T16:59:00Z'))).toBeNull();
    expect(dueWeek(base, at('2027-01-10T18:00:00Z'))).toBeNull();
  });
  it('is not due on another weekday', () => expect(dueWeek(base, at('2027-01-11T17:00:00Z'))).toBeNull());
  it('respects the time zone (same instant, different weekday/time)', () => {
    const ny = { ...base, timezone: 'America/New_York' }; // 17:00Z Sunday = 12:00 in New York
    expect(dueWeek(ny, at('2027-01-10T17:00:00Z'))).toBeNull();
    expect(dueWeek(ny, at('2027-01-10T23:00:00Z'))).toBe(1); // 18:00 New York
  });
  it('sends nothing before onboarding, without consent, or after unsubscribing', () => {
    expect(dueWeek({ ...base, onboarded_at: null }, at('2027-01-10T17:00:00Z'))).toBeNull();
    expect(dueWeek({ ...base, reminder_consent: false }, at('2027-01-10T17:00:00Z'))).toBeNull();
    expect(dueWeek({ ...base, reminders_stopped_at: '2027-01-05T00:00:00Z' }, at('2027-01-10T17:00:00Z'))).toBeNull();
  });
  it('sends nothing outside the Playbook year', () => {
    expect(dueWeek(base, at('2026-12-20T17:00:00Z'))).toBeNull(); // a Sunday before Kickoff
    expect(dueWeek(base, at('2028-01-09T17:00:00Z'))).toBeNull(); // a Sunday after week 52
  });
  it('the kickoff Sunday is week 0', () => expect(dueWeek(base, at('2027-01-03T17:00:00Z'))).toBe(0));
  it('handles midnight reminders', () => {
    const p = { ...base, reminder_time: '00:00' };
    expect(dueWeek(p, at('2027-01-09T23:10:00Z'))).toBe(1); // 00:10 Sunday Lagos
  });
});

describe('localMinutes', () => {
  it('returns minutes since local midnight', () => expect(localMinutes('Africa/Lagos', at('2027-01-10T17:30:00Z'))).toBe(18 * 60 + 30));
});

describe('buildReminderEmail', () => {
  it('has the required subject, check-in link and unsubscribe link', () => {
    const e = buildReminderEmail({ name: 'Ada', unsubscribe_token: 'abc' }, 12);
    expect(e.subject).toBe('Your 15-minute weekly reset');
    expect(e.text).toContain('/2027/week/12');
    expect(e.text).toContain('/2027/unsubscribe?token=abc');
    expect(e.html).toContain('/2027/week/12');
  });
  it('escapes names in HTML', () => {
    expect(buildReminderEmail({ name: '<b>x</b>', unsubscribe_token: 't' }, 1).html).not.toContain('<b>x</b>');
  });
});
