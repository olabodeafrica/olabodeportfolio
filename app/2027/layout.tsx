import type { Metadata, Viewport } from 'next';
import { Archivo_Black, Fira_Sans } from 'next/font/google';
import './playbook.css';

// Fonts load only for /2027 routes, so the rest of the portfolio is unaffected.
const archivo = Archivo_Black({ weight: '400', subsets: ['latin'], variable: '--font-archivo', display: 'swap' });
const fira = Fira_Sans({ weight: ['400', '500', '600'], subsets: ['latin'], variable: '--font-fira', display: 'swap' });

export const metadata: Metadata = {
  manifest: '/2027/manifest.webmanifest',
  icons: { apple: '/2027/icons/180' },
  appleWebApp: { capable: true, title: '2027 Playbook', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#FBF6EE', colorScheme: 'light' };

export default function PlaybookLayout({ children }: { children: React.ReactNode }) {
  return <div className={`pb ${archivo.variable} ${fira.variable}`}>{children}</div>;
}
