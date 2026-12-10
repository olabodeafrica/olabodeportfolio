import type { Metadata } from 'next';
import { RegisterForm } from '@/components/playbook/AuthForms';
import { PbAuthPage } from '@/components/playbook/PbShell';

export const metadata: Metadata = {
  title: { absolute: 'Activate your dashboard — The 2027 Life Playbook' },
  robots: { index: false, follow: false },
  alternates: { canonical: '/2027/register' },
};

export default function RegisterPage() {
  return (
    <PbAuthPage title="Activate your dashboard" lede="Use the email you bought with, or the order code from your Selar delivery message. We will email you a link to confirm it is you.">
      <RegisterForm />
    </PbAuthPage>
  );
}
