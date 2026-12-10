import { SITE } from '@/lib/site';
import { currentWeek, todayInZone, weekOfDate } from '@/lib/playbook-calendar';
import { weekdayOf } from './metrics';

export type ReminderProfile = {
  id: string; name: string | null; timezone: string; reminder_day: number; reminder_time: string;
  reminder_consent: boolean; reminders_stopped_at: string | null; onboarded_at: string | null; unsubscribe_token: string;
};

/** Minutes since midnight in the given time zone. */
export function localMinutes(timeZone: string, now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value ?? 0);
  return (get('hour') % 24) * 60 + get('minute');
}

/**
 * Is this person's weekly reminder due right now? True from their chosen time until `lookbackMinutes` later, on their chosen
 * weekday in their own time zone. The job runs every 15 minutes but schedulers can run late, so the window is wider than 15
 * minutes; the send log (one row per user per week) is what guarantees nobody gets a second email.
 * Returns the Playbook week to log against, or null if not due.
 */
export function dueWeek(p: ReminderProfile, now: Date, lookbackMinutes = 60): number | null {
  if (!p.onboarded_at || !p.reminder_consent || p.reminders_stopped_at) return null; // week 0 before onboarding: nothing
  const localDate = todayInZone(p.timezone, now);
  if (weekOfDate(localDate) === null) return null;
  if (weekdayOf(localDate) !== p.reminder_day) return null;
  const [h, m] = p.reminder_time.split(':').map(Number);
  const since = localMinutes(p.timezone, now) - (h * 60 + m);
  return since >= 0 && since < lookbackMinutes ? currentWeek(localDate) : null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function reminderLinks(week: number, token: string) {
  return {
    checkin: `${SITE.url}/2027/week/${week}`,
    unsubscribe: `${SITE.url}/2027/unsubscribe?token=${token}`,
    oneClick: `${SITE.url}/api/2027/unsubscribe?token=${token}`,
  };
}

export function buildReminderEmail(p: Pick<ReminderProfile, 'name' | 'unsubscribe_token'>, week: number) {
  const { checkin, unsubscribe } = reminderLinks(week, p.unsubscribe_token);
  const hi = p.name ? `Hi ${p.name},` : 'Hi,';
  const subject = 'Your 15-minute weekly reset';
  const text = `${hi}

It's time for your weekly reset. Fifteen minutes: your ONE thing, your Big 3 moves, your habits and a quick honest look at the week.

Open this week's check-in:
${checkin}

You are receiving this because you asked for weekly reminders in The 2027 Life Playbook.
Unsubscribe: ${unsubscribe}
`;
  const html = `<!doctype html><html><body style="margin:0;background:#FBF6EE;font-family:Arial,Helvetica,sans-serif;color:#1E2A3A">
<div style="max-width:480px;margin:0 auto;padding:28px 20px">
<p style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#A8431F;margin:0 0 12px">The 2027 Life Playbook</p>
<h1 style="font-size:24px;line-height:1.2;margin:0 0 16px">Your 15-minute weekly reset</h1>
<p style="font-size:16px;line-height:1.6;margin:0 0 20px">${esc(hi)}<br>It's time for your weekly reset: your ONE thing, your Big 3 moves, your habits and a quick honest look at the week.</p>
<p style="margin:0 0 28px"><a href="${esc(checkin)}" style="display:inline-block;background:#C4532F;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:999px">Open this week's check-in</a></p>
<p style="font-size:13px;line-height:1.5;color:#46546a;margin:0">You are receiving this because you asked for weekly reminders. <a href="${esc(unsubscribe)}" style="color:#2D4F8C">Unsubscribe</a>.</p>
</div></body></html>`;
  return { subject, text, html };
}
