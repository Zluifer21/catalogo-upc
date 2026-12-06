import type { AuthConfig } from '../config/auth-env';

/** Injection token for the validated authentication settings. */
export const AUTH_CONFIG = Symbol('AUTH_CONFIG');
export type { AuthConfig };

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const JWT_ALGORITHM = 'HS256';
export const INVALID_CREDENTIALS_MESSAGE = 'Credenciales inválidas';
