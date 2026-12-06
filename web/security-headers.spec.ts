import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
} from './security-headers';

function directive(policy: string, name: string): string | undefined {
  return policy
    .split('; ')
    .find((part) => part.startsWith(`${name} `) || part === name);
}

describe('buildContentSecurityPolicy', () => {
  const production = buildContentSecurityPolicy(false);

  it('blocks framing, plugins and foreign form targets', () => {
    expect(directive(production, 'frame-ancestors')).toBe(
      "frame-ancestors 'none'",
    );
    expect(directive(production, 'object-src')).toBe("object-src 'none'");
    expect(directive(production, 'form-action')).toBe("form-action 'self'");
    expect(directive(production, 'base-uri')).toBe("base-uri 'self'");
  });

  it('restricts connections to the same origin in production', () => {
    expect(directive(production, 'connect-src')).toBe("connect-src 'self'");
    expect(production).not.toContain('ws:');
  });

  it('never allows eval in production', () => {
    expect(production).not.toContain('unsafe-eval');
  });

  it('allows eval and websockets only in development', () => {
    const development = buildContentSecurityPolicy(true);
    expect(directive(development, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(development, 'connect-src')).toContain('ws:');
  });

  it('never opens a source to every origin', () => {
    expect(production).not.toMatch(/(^|[ ;])\*($|[ ;])/);
  });
});

describe('buildSecurityHeaders', () => {
  const byKey = Object.fromEntries(
    buildSecurityHeaders(false).map(({ key, value }) => [key, value]),
  );

  it('sends the policy and the framing and sniffing protections', () => {
    expect(byKey['Content-Security-Policy']).toBeDefined();
    expect(byKey['X-Frame-Options']).toBe('DENY');
    expect(byKey['X-Content-Type-Options']).toBe('nosniff');
  });

  it('limits the referrer and powerful features', () => {
    expect(byKey['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(byKey['Permissions-Policy']).toContain('camera=()');
  });
});
