import type { NextConfig } from 'next';

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const live = supabase.replace(/^http/, 'ws');
const dev = process.env.NODE_ENV !== 'production';
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: blob: https://res.cloudinary.com ${supabase}`,
  `media-src 'self' blob: ${supabase}`,
  `connect-src 'self' ${supabase} ${live} https://api.cloudinary.com${dev ? ' ws:' : ''}`,
  `font-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `object-src 'none'`,
].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // Screens hold no data of their own, so the browser may keep and reuse them.
  experimental: { staleTimes: { dynamic: 300, static: 300 } },
  // Stories used to be called Pulse.
  async redirects() { return [{ source: '/pulse', destination: '/stories', permanent: false }, { source: '/pulse/new', destination: '/stories/new', permanent: false }]; },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
    ] }];
  },
};
export default config;
