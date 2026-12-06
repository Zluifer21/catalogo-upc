import { parseDurationSeconds, readAuthConfig } from './auth-env';

const SECRET = 'x'.repeat(32);

function reader(env: Record<string, string>) {
  return (key: string) => env[key];
}

describe('readAuthConfig', () => {
  it('applies defaults when only the secret is set', () => {
    expect(readAuthConfig(reader({ JWT_SECRET: SECRET }))).toEqual({
      jwtSecret: SECRET,
      jwtExpiresInSeconds: 8 * 3600,
      cookieSecure: false,
      corsOrigin: 'http://localhost:3001',
      loginRateLimit: 5,
      loginRateWindowSeconds: 60,
    });
  });

  it('reads every setting', () => {
    const config = readAuthConfig(
      reader({
        JWT_SECRET: SECRET,
        JWT_EXPIRES_IN: '30m',
        COOKIE_SECURE: 'TRUE',
        CORS_ORIGIN: 'https://tienda.example',
        LOGIN_RATE_LIMIT: '10',
        LOGIN_RATE_WINDOW_SECONDS: '120',
      }),
    );
    expect(config).toMatchObject({
      jwtExpiresInSeconds: 1800,
      cookieSecure: true,
      corsOrigin: 'https://tienda.example',
      loginRateLimit: 10,
      loginRateWindowSeconds: 120,
    });
  });

  it('rejects a missing secret', () => {
    expect(() => readAuthConfig(reader({}))).toThrow('JWT_SECRET');
  });

  it('rejects a secret shorter than 32 characters', () => {
    expect(() =>
      readAuthConfig(reader({ JWT_SECRET: 'x'.repeat(31) })),
    ).toThrow('menos de 32 caracteres');
  });

  it.each(['1', 'yes', 'on', 'verdadero'])(
    'rejects COOKIE_SECURE=%s instead of silently disabling it',
    (value) => {
      expect(() =>
        readAuthConfig(reader({ JWT_SECRET: SECRET, COOKIE_SECURE: value })),
      ).toThrow('COOKIE_SECURE');
    },
  );

  it('accepts COOKIE_SECURE=false and an empty value', () => {
    for (const value of ['false', 'FALSE', '']) {
      expect(
        readAuthConfig(reader({ JWT_SECRET: SECRET, COOKIE_SECURE: value }))
          .cookieSecure,
      ).toBe(false);
    }
  });

  it.each([
    ['http://localhost:3001/', 'http://localhost:3001'],
    ['https://tienda.example/app?x=1', 'https://tienda.example'],
    ['HTTP://LocalHost:3001', 'http://localhost:3001'],
  ])('normalizes CORS_ORIGIN %s to its origin', (value, origin) => {
    expect(
      readAuthConfig(reader({ JWT_SECRET: SECRET, CORS_ORIGIN: value }))
        .corsOrigin,
    ).toBe(origin);
  });

  it.each(['localhost:3001', 'ftp://host', 'no es una url'])(
    'rejects CORS_ORIGIN=%s',
    (value) => {
      expect(() =>
        readAuthConfig(reader({ JWT_SECRET: SECRET, CORS_ORIGIN: value })),
      ).toThrow('CORS_ORIGIN');
    },
  );

  it('rejects an invalid rate limit', () => {
    expect(() =>
      readAuthConfig(reader({ JWT_SECRET: SECRET, LOGIN_RATE_LIMIT: '0' })),
    ).toThrow('LOGIN_RATE_LIMIT');
  });
});

describe('parseDurationSeconds', () => {
  it.each([
    ['45s', 45],
    ['15m', 900],
    ['8h', 28800],
    ['7d', 604800],
  ])('parses %s', (value, seconds) => {
    expect(parseDurationSeconds(value)).toBe(seconds);
  });

  it.each(['', '8', 'h', '0h', '-1h', '1.5h', '8 horas'])(
    'rejects "%s"',
    (value) => {
      expect(() => parseDurationSeconds(value)).toThrow('JWT_EXPIRES_IN');
    },
  );
});
