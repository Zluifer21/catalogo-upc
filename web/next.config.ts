import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import { buildSecurityHeaders } from './security-headers';

const apiUrl = (process.env.API_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);

export default function config(phase: string): NextConfig {
  const isDevelopment = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    poweredByHeader: false,
    // The browser only talks to this origin; /api/* is forwarded to the API.
    // That keeps the session cookie same-site and needs no open CORS.
    async rewrites() {
      return [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }];
    },
    async headers() {
      return [
        { source: '/:path*', headers: buildSecurityHeaders(isDevelopment) },
      ];
    },
  };
}
