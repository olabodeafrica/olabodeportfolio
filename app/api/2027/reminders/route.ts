import { NextResponse } from 'next/server';
import { pbAdminClient, pbConfigured } from '@/lib/playbook/db';
import { mailerConfigured, sendMail } from '@/lib/playbook/mailer';
import { buildReminderEmail, dueWeek, reminderLinks, type ReminderProfile } from '@/lib/playbook/reminders';

// Weekly-reset reminders. A scheduler (GitHub Actions, every 15 minutes) calls this with `Authorization: Bearer $CRON_SECRET`.
//   ?dry=1  (or PLAYBOOK_REMINDERS_DRY_RUN=true)  lists who WOULD be emailed; sends nothing, logs nothing.
//   ?now=ISO  only honoured in dry-run mode, to preview any moment.
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!pbConfigured()) return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });

  const url = new URL(request.url);
  const dry = url.searchParams.get('dry') === '1' || process.env.PLAYBOOK_REMINDERS_DRY_RUN === 'true';
  const override = dry ? url.searchParams.get('now') : null;
  const now = override && !Number.isNaN(Date.parse(override)) ? new Date(override) : new Date();
  if (!dry && !mailerConfigured()) return NextResponse.json({ error: 'SMTP not configured' }, { status: 503 });

  const db = pbAdminClient();
  const { data: profiles, error } = await db.from('pb_profiles')
    .select('id, name, timezone, reminder_day, reminder_time, reminder_consent, reminders_stopped_at, onboarded_at, unsubscribe_token')
    .eq('reminder_consent', true).is('reminders_stopped_at', null).not('onboarded_at', 'is', null);
  if (error) { console.error('[reminders] profiles', error.message); return NextResponse.json({ error: 'Query failed' }, { status: 500 }); }

  const due = ((profiles ?? []) as ReminderProfile[]).flatMap(p => { const week = dueWeek(p, now); return week === null ? [] : [{ p, week }]; });
  const result = { dry, now: now.toISOString(), checked: profiles?.length ?? 0, due: due.length, sent: 0, skippedDuplicate: 0, failed: 0, wouldSend: [] as { user: string; week: number }[] };

  for (const { p, week } of due) {
    if (dry) { result.wouldSend.push({ user: p.id.slice(0, 8), week }); continue; }

    // Claim first. The unique (user_id, week_no) row means two overlapping runs can never both send.
    const { error: claimErr } = await db.from('pb_reminder_log').insert({ user_id: p.id, week_no: week });
    if (claimErr) { if (claimErr.code === '23505') result.skippedDuplicate++; else { result.failed++; console.error('[reminders] claim', claimErr.message); } continue; }

    try {
      const { data } = await db.auth.admin.getUserById(p.id);
      const to = data.user?.email;
      if (!to) throw new Error('no email on account');
      const msg = buildReminderEmail(p, week);
      await sendMail({ to, ...msg, headers: { 'List-Unsubscribe': `<${reminderLinks(week, p.unsubscribe_token).oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
      result.sent++;
    } catch (err) {
      // Release the claim so the next run (still inside the window) can retry.
      await db.from('pb_reminder_log').delete().eq('user_id', p.id).eq('week_no', week);
      result.failed++;
      console.error('[reminders] send failed', p.id.slice(0, 8), err instanceof Error ? err.message : err);
    }
  }
  return NextResponse.json(result);
}

export const GET = run;
export const POST = run;
