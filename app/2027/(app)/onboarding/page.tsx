import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import OnboardingWizard from '@/components/playbook/OnboardingWizard';
import { requireMember } from '@/lib/playbook/access';

export const metadata: Metadata = { title: { absolute: 'Set up — The 2027 Life Playbook' } };

export default async function OnboardingPage() {
  const { profile } = await requireMember({ onboarded: false });
  if (profile.onboarded_at) redirect('/2027/dashboard');
  return <OnboardingWizard defaultName={profile.name ?? ''} defaultConsent={profile.reminder_consent} canDownload={!!process.env.PLAYBOOK_STAMP_SECRET} />;
}
