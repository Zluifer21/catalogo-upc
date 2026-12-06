import type { NextConfig } from 'next';

const apiUrl = (process.env.API_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);

const nextConfig: NextConfig = {
  // The browser only talks to this origin; /api/* is forwarded to the API.
  // That keeps the session cookie same-site and needs no open CORS.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }];
  },
};

export default nextConfig;
