import type { Metadata } from 'next';
import Link from 'next/link';
import { PbAuthPage } from '@/components/playbook/PbShell';
import { stopReminders } from '@/lib/playbook/unsubscribe';

export const metadata: Metadata = { title: { absolute: 'Unsubscribe — The 2027 Life Playbook' }, robots: { index: false, follow: false } };

async function confirm(form: FormData) {
  'use server';
  const { redirect } = await import('next/navigation');
  const token = String(form.get('token') ?? '');
  redirect(`/2027/unsubscribe?${(await stopReminders(token)) ? 'done=1' : 'error=1'}`);
}

// Shows a confirm button instead of unsubscribing on page load, so email scanners cannot trigger it.
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string; done?: string; error?: string }> }) {
  const { token, done, error } = await searchParams;
  if (done) return <PbAuthPage title="You are unsubscribed" lede="No more weekly reminder emails. You can turn them back on any time in Settings."><Link href="/2027/dashboard" className="pb-btn">Go to my dashboard</Link></PbAuthPage>;
  if (error || !token) return <PbAuthPage title="That link did not work" lede="It may be incomplete. You can switch reminders off any time in Settings."><Link href="/2027/settings" className="pb-btn">Open Settings</Link></PbAuthPage>;
  return (
    <PbAuthPage title="Stop weekly reminders?" lede="You will no longer get the weekly reset email. Your dashboard and data are not affected.">
      <form action={confirm} className="pb-form">
        <input type="hidden" name="token" value={token} />
        <button className="pb-btn pb-btn--ink">Yes, unsubscribe me</button>
      </form>
    </PbAuthPage>
  );
}
