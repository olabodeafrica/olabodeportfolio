import type { Metadata } from 'next';
import { BuyLink, WaitlistForm } from '@/components/playbook/AuthForms';
import { PbAuthPage } from '@/components/playbook/PbShell';
import { PERSON } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Get the Playbook — The 2027 Life Playbook' },
  robots: { index: false, follow: false },
  alternates: { canonical: '/2027/waitlist' },
};

export default async function WaitlistPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <PbAuthPage
      title="We could not find a purchase yet"
      lede="The dashboard comes with the Playbook. If you bought it with a different email, go back and try that one."
    >
      <div className="pb-notice">
        <h2>Just bought it?</h2>
        <p>
          New purchases can take a few minutes to come through. Wait a little, then{' '}
          <a href="/2027/register">try again</a>. Still stuck? Email{' '}
          <a href={`mailto:${PERSON.email}?subject=${encodeURIComponent('2027 Playbook: activate my dashboard')}`}>{PERSON.email}</a>{' '}
          with your Selar order number and I will activate it for you.
        </p>
      </div>
      <h2 className="pb-auth__sub">Haven&apos;t bought it yet?</h2>
      <div className="pb-hero__cta"><BuyLink /></div>
      <h2 className="pb-auth__sub">Not ready to buy?</h2>
      <p className="pb-auth__lede">Leave your email and I will let you know about the Playbook.</p>
      <WaitlistForm defaultEmail={email?.slice(0, 254)} />
    </PbAuthPage>
  );
}
