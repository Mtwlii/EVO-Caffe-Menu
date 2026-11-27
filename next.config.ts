import type { NextConfig } from 'next';

// Standalone output = plain Node server (node .next/standalone/server.js). Works on any Node host (Hostinger Node.js, VPS, Docker). No Vercel-only APIs are used.
const nextConfig: NextConfig = { output: 'standalone' };
export default nextConfig;
