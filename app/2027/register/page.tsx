import type { Metadata } from 'next';
import { RegisterForm } from '@/components/playbook/AuthForms';
import { PbAuthPage } from '@/components/playbook/PbShell';

export const metadata: Metadata = {
  title: { absolute: 'Activate your dashboard — The 2027 Life Playbook' },
  robots: { index: false, follow: false },
  alternates: { canonical: '/2027/register' },
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <PbAuthPage title="Activate your dashboard" lede="Use the email you bought with, or an order code if I sent you one. We will email you a link to confirm it is you.">
      <RegisterForm defaultEmail={email?.slice(0, 254)} />
    </PbAuthPage>
  );
}
