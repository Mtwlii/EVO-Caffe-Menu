import type { NextConfig } from 'next';

// Standalone output = plain Node server (node .next/standalone/server.js). Works on any Node host (Hostinger Node.js, VPS, Docker). No Vercel-only APIs are used.
const dev = process.env.NODE_ENV !== 'production';
let supa = ''; try { supa = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').origin; } catch {}

// Content Security Policy. Next.js needs inline scripts/styles for its own bootstrap, so script-src keeps 'unsafe-inline' (no nonces); the rest is tight:
// nothing can be framed, no plugins, forms only post to ourselves, the browser can only talk to this site and the Supabase project.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (dev ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' " + supa + (dev ? ' ws: http://localhost:*' : ''),
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Old static-site URLs (printed QR codes, saved links, open order-tracking tabs) keep working. Query strings are kept.
  async redirects() {
    return [
      { source: '/order.html', destination: '/order', permanent: false },
      { source: '/index.html', destination: '/', permanent: false },
      { source: '/admin/index.html', destination: '/admin', permanent: false },
      { source: '/cover.jpg', destination: '/brands/evo/cover.jpg', permanent: false },
      { source: '/assets/qr-menu.svg', destination: '/brands/evo/qr-menu.svg', permanent: false },
      { source: '/assets/evo-logo-bw.svg', destination: '/brands/evo/logo.svg', permanent: false },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    ] }, { source: '/admin/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] }, { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] }];
  },
};
export default nextConfig;
