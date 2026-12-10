import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PbAuthPage } from '@/components/playbook/PbShell';
import { CIRCLES_ENABLED } from '@/lib/playbook-config';

// v2. The database tables and RLS policies already exist; the UI stays hidden until CIRCLES_ENABLED=true.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function CirclePage() {
  if (!CIRCLES_ENABLED) notFound();
  return <PbAuthPage title="Mastermind circles" lede="Coming soon." />;
}
