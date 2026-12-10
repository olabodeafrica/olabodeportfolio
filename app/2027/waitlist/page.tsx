import type { Metadata } from 'next';
import { BuyLink, WaitlistForm } from '@/components/playbook/AuthForms';
import { PbAuthPage } from '@/components/playbook/PbShell';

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
      lede="The dashboard comes with the Playbook. If you bought it with a different email, go back and try that one. If you have not bought it yet, you can get it now."
    >
      <div className="pb-hero__cta"><BuyLink /></div>
      <h2 className="pb-auth__sub">Not ready yet?</h2>
      <p className="pb-auth__lede">Leave your email and I will let you know about the Playbook.</p>
      <WaitlistForm defaultEmail={email?.slice(0, 254)} />
    </PbAuthPage>
  );
}
