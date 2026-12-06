import type { CookieOptions } from 'express';
import type { AuthConfig } from './auth.constants';

/** Attributes shared by setting and clearing the session cookie, so the clear matches. */
export function sessionCookieOptions(config: AuthConfig): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    secure: config.cookieSecure,
  };
}

/** Express expects the cookie lifetime in milliseconds. */
export function cookieLifetime(expiresInSeconds: number): number {
  return expiresInSeconds * 1000;
}
