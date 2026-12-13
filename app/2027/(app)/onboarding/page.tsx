import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import DownloadCard from '@/components/playbook/DownloadCard';
import OnboardingWizard from '@/components/playbook/OnboardingWizard';
import { requireMember } from '@/lib/playbook/access';

export const metadata: Metadata = { title: { absolute: 'Set up — The 2027 Life Playbook' } };

export default async function OnboardingPage() {
  const { profile } = await requireMember({ onboarded: false });
  if (profile.onboarded_at) redirect('/2027/dashboard');
  return (
    <>
      <DownloadCard narrow blurb="Download your Playbook now and finish setting up whenever you like." />
      <p className="pb-fine pb-skip"><Link href="/2027/dashboard">Finish setup later</Link></p>
      <OnboardingWizard defaultName={profile.name ?? ''} defaultConsent={profile.reminder_consent} />
    </>
  );
}
