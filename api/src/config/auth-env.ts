export interface AuthConfig {
  jwtSecret: string;
  /** Token lifetime in seconds; the cookie uses the same value as Max-Age. */
  jwtExpiresInSeconds: number;
  cookieSecure: boolean;
  corsOrigin: string;
  loginRateLimit: number;
  loginRateWindowSeconds: number;
}

export const MIN_JWT_SECRET_LENGTH = 32;
const DEFAULT_EXPIRES_IN = '8h';
const DEFAULT_LOGIN_RATE_LIMIT = 5;
const DEFAULT_LOGIN_RATE_WINDOW_SECONDS = 60;
const DEFAULT_CORS_ORIGIN = 'http://localhost:3001';

const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

/** Parses durations such as `30m`, `8h` or `7d` into seconds. */
export function parseDurationSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match || Number(match[1]) === 0) {
    throw new Error(
      `JWT_EXPIRES_IN no es válido ("${value}"). Usa un número positivo con unidad s, m, h o d, por ejemplo 8h.`,
    );
  }
  return Number(match[1]) * UNIT_SECONDS[match[2]];
}

function parseBoolean(key: string, value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  if (!normalized || normalized === 'false') return false;
  if (normalized === 'true') return true;
  throw new Error(`${key} debe ser true o false (valor: "${value}").`);
}

/** Reduces a URL to its origin, so a trailing slash or path cannot break the comparison. */
function parseOrigin(key: string, value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:')
      return url.origin;
  } catch {
    // falls through to the error below
  }
  throw new Error(
    `${key} debe ser una dirección http o https, por ejemplo http://localhost:3001 (valor: "${value}").`,
  );
}

function parsePositiveInteger(key: string, value: string): number {
  if (!/^\d+$/.test(value.trim()) || Number(value) < 1) {
    throw new Error(`${key} debe ser un entero positivo (valor: "${value}").`);
  }
  return Number(value);
}

/** Reads and validates the authentication settings, failing with a clear message. */
export function readAuthConfig(
  get: (key: string) => string | undefined,
): AuthConfig {
  const jwtSecret = get('JWT_SECRET') ?? '';
  if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET falta o tiene menos de ${MIN_JWT_SECRET_LENGTH} caracteres. Defínelo en el .env con un valor largo y aleatorio.`,
    );
  }

  const rateLimit = get('LOGIN_RATE_LIMIT')?.trim();
  const rateWindow = get('LOGIN_RATE_WINDOW_SECONDS')?.trim();

  return {
    jwtSecret,
    jwtExpiresInSeconds: parseDurationSeconds(
      get('JWT_EXPIRES_IN')?.trim() || DEFAULT_EXPIRES_IN,
    ),
    cookieSecure: parseBoolean('COOKIE_SECURE', get('COOKIE_SECURE')),
    corsOrigin: parseOrigin(
      'CORS_ORIGIN',
      get('CORS_ORIGIN')?.trim() || DEFAULT_CORS_ORIGIN,
    ),
    loginRateLimit: rateLimit
      ? parsePositiveInteger('LOGIN_RATE_LIMIT', rateLimit)
      : DEFAULT_LOGIN_RATE_LIMIT,
    loginRateWindowSeconds: rateWindow
      ? parsePositiveInteger('LOGIN_RATE_WINDOW_SECONDS', rateWindow)
      : DEFAULT_LOGIN_RATE_WINDOW_SECONDS,
  };
}
