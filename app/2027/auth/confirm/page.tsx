import type { Metadata } from 'next';
import Link from 'next/link';
import { PbAuthPage } from '@/components/playbook/PbShell';
import { maskEmail } from '@/lib/playbook/stamp';
import { verifyTicket } from '@/lib/playbook/ticket';

export const metadata: Metadata = { title: { absolute: 'Open your dashboard — The 2027 Life Playbook' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// The emailed button lands here. Nothing is used up by merely opening this page, so email scanners that pre-open
// links can't spoil it; the person taps the button below, which POSTs to /2027/auth/ticket.
export default async function Confirm({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const ticket = verifyTicket(t);
  if (!ticket) {
    return (
      <PbAuthPage title="That link has expired" lede="Sign-in links only work for a short while. It takes a few seconds to get a fresh one.">
        <div className="pb-hero__cta"><Link href="/2027/login" className="pb-btn pb-btn--primary">Get a new link</Link></div>
      </PbAuthPage>
    );
  }
  return (
    <PbAuthPage title="Almost there" lede={`Tap the button to open your 2027 dashboard as ${maskEmail(ticket.e)}.`}>
      <form method="post" action="/2027/auth/ticket" className="pb-form">
        <input type="hidden" name="t" value={t} />
        <button className="pb-btn pb-btn--primary">Open my dashboard</button>
      </form>
    </PbAuthPage>
  );
}
