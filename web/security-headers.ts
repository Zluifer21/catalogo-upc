export interface Header {
  key: string;
  value: string;
}

/**
 * Content-Security-Policy for the app. Next.js emits inline scripts without
 * nonces, so script-src needs 'unsafe-inline'; everything else is locked to
 * the same origin. Development also needs 'unsafe-eval' and a websocket for
 * hot reloading.
 */
export function buildContentSecurityPolicy(isDevelopment: boolean): string {
  const scriptSrc = ["'self'", "'unsafe-inline'"];
  const connectSrc = ["'self'"];
  if (isDevelopment) {
    scriptSrc.push("'unsafe-eval'");
    connectSrc.push('ws:', 'wss:');
  }

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connectSrc.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function buildSecurityHeaders(isDevelopment: boolean): Header[] {
  return [
    {
      key: 'Content-Security-Policy',
      value: buildContentSecurityPolicy(isDevelopment),
    },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=()',
    },
  ];
}
