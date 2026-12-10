import type { Metadata } from 'next';
import { Cormorant_Garamond, DM_Sans } from 'next/font/google';
import { AmbientBackground } from '@/components/ambient/AmbientBackground';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { PageLoader } from '@/components/layout/PageLoader';
import { Providers } from '@/components/layout/Providers';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ToastStack } from '@/components/layout/ToastStack';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cremora — Specialty Roastery & The Composer',
  description:
    'Compose your bespoke specialty coffee, matcha, French pastry, or savoury creation layer by layer with live physical pouring animations at Cremora.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${dmSans.variable}`}>
      <body className="relative min-h-screen bg-bg text-ink antialiased selection:bg-sage/30 selection:text-ink">
        <Providers>
          <AmbientBackground />
          <PageLoader />
          <div className="relative z-10 flex min-h-screen flex-col">
            <SiteHeader />
            <div className="flex-1">{children}</div>
            <SiteFooter />
          </div>
          <CartDrawer />
          <ToastStack />
        </Providers>
      </body>
    </html>
  );
}
