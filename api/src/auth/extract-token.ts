import { ACCESS_TOKEN_COOKIE } from './auth.constants';

const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Finds the session token: the Authorization header first, then the cookie.
 * The request body is never consulted (D-05).
 */
export function extractToken(
  authorization: string | undefined,
  cookies: Record<string, unknown> | undefined,
): string | null {
  const bearer = authorization ? BEARER.exec(authorization.trim()) : null;
  if (bearer) return bearer[1];

  const cookie = cookies?.[ACCESS_TOKEN_COOKIE];
  return typeof cookie === 'string' && cookie.length > 0 ? cookie : null;
}
