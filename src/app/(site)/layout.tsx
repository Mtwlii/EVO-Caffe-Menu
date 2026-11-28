import type { Metadata, Viewport } from 'next';
import { LangGate } from '@/shared/i18n/LangGate';
import { LANG_BOOT } from '@/shared/i18n/boot';
import '@/shared/styles/i18n.css';
import { getServerBrand } from '@/shared/lib/serverConfig';
import '@/shared/styles/tokens.css';
import '@/shared/styles/live/base.css';
import '@/shared/styles/live/hero.css';
import '@/shared/styles/live/nav.css';
import '@/shared/styles/live/menu.css';
import '@/shared/styles/live/data.css';
import '@/shared/styles/live/footer.css';
import '@/shared/styles/live/contact.css';
import '@/shared/styles/live/cart.css';
import '@/shared/styles/live/print.css';
import { translate } from '@/shared/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const b = await getServerBrand();
  return { title: b.name + ' — Menu', description: b.name + translate(b.lang, ' — القائمة الكاملة'), robots: { index: false, follow: false }, icons: { icon: '/favicon.svg' } };
}
export const viewport: Viewport = { themeColor: '#17100b', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body><LangGate>{children}</LangGate></body>
    </html>
  );
}
