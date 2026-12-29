import '@fontsource-variable/libre-franklin';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SubTrack', template: '%s | SubTrack' },
  description: "Gestionnaire personnel d'abonnements et de finances",
  appleWebApp: { capable: true, title: 'SubTrack', statusBarStyle: 'default' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr-CA">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
