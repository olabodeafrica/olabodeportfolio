import type { Metadata, Viewport } from 'next';
import './playbook.css';

// Fonts come from the root layout (Source Serif 4 + DM Sans), so the Playbook matches the portfolio.

export const metadata: Metadata = {
  manifest: '/2027/manifest.webmanifest',
  icons: { apple: '/2027/icons/180' },
  appleWebApp: { capable: true, title: '2027 Playbook', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#faf9f5', colorScheme: 'light' };

export default function PlaybookLayout({ children }: { children: React.ReactNode }) {
  return <div className="pb">{children}</div>;
}
