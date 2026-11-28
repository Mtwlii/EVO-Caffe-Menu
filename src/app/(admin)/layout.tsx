import type { Metadata, Viewport } from 'next';
import { getServerBrand } from '@/shared/lib/serverConfig';
import '@/shared/styles/tokens.css';
import '@/shared/styles/live/admin.css';
import '@/shared/styles/busy.css';

export async function generateMetadata(): Promise<Metadata> {
  const b = await getServerBrand();
  return { title: b.name + ' Admin', robots: { index: false, follow: false }, icons: { icon: '/favicon.svg' } };
}
export const viewport: Viewport = { themeColor: '#080c15', width: 'device-width', initialScale: 1 };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
