import type { Metadata } from 'next';
import Link from 'next/link';
import { signOutAction } from '@/app/2027/actions';
import { PbHeader } from '@/components/playbook/PbShell';

// The signed-in app: never indexed, never cached.
export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pb-wrap">
      <PbHeader>
        <Link href="/2027/dashboard">Dashboard</Link>
        <Link href="/2027/settings">Settings</Link>
        <form action={signOutAction}><button className="pb-linkbtn pb-signout">Sign out</button></form>
      </PbHeader>
      <main id="main" className="pb-app">{children}</main>
    </div>
  );
}
