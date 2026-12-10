import type { Metadata } from 'next';
import { LoginForm } from '@/components/playbook/AuthForms';
import { safeNext } from '@/lib/playbook/origin';
import { PbAuthPage } from '@/components/playbook/PbShell';

export const metadata: Metadata = {
  title: { absolute: 'Sign in — The 2027 Life Playbook' },
  robots: { index: false, follow: false },
  alternates: { canonical: '/2027/login' },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <PbAuthPage title="Sign in" lede="Welcome back. We will email you a link, or you can use a password.">
      {error && <p className="pb-error" role="alert">That sign-in link did not work or has expired. Request a new one below.</p>}
      <LoginForm next={safeNext(next)} />
    </PbAuthPage>
  );
}
