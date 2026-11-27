import type { Metadata } from 'next';
import '@/shared/styles/tokens.css';
import './globals.css';

export const metadata: Metadata = { title: 'EVO Cafe (Next.js trial copy)', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
