import type { Metadata } from 'next';
import { IBM_Plex_Sans, IBM_Plex_Mono } from 'next/font/google';
import Link from 'next/link';
import { Scale, Receipt, Users } from 'lucide-react';
import './globals.css';

const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PlotWeigh',
  description: 'Weighbridge-side capture of farmer and plot identity for every delivery.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <div className="app-shell">
          <header className="app-header">
            <Link href="/" className="app-brand">
              <span className="app-brand-mark mono">PW</span>
              <span>PlotWeigh</span>
            </Link>
            <nav className="app-nav" aria-label="Primary">
              <Link href="/weigh" className="app-nav-link">
                <Scale className="icon" aria-hidden="true" />
                Weigh
              </Link>
              <Link href="/tickets" className="app-nav-link">
                <Receipt className="icon" aria-hidden="true" />
                Tickets
              </Link>
              <Link href="/registry" className="app-nav-link">
                <Users className="icon" aria-hidden="true" />
                Registry
              </Link>
            </nav>
          </header>
          <main className="app-main">{children}</main>
        </div>
      </body>
    </html>
  );
}
