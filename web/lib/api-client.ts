/**
 * The only way the Front talks to the API. It sends the session cookie, adds
 * the header the API requires on state-changing requests (CSRF defence) and
 * handles an expired session in one place.
 */

const API_PREFIX = '/api';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const LOGIN_PATH = '/auth/login';

export const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Inténtalo de nuevo.';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  /** Lets the caller cancel a request that is no longer needed. */
  signal?: AbortSignal;
}

let onUnauthorized: (() => void) | undefined;

/** Registers what to do when the API says the session is gone (401). */
export function setUnauthorizedHandler(handler: (() => void) | undefined) {
  onUnauthorized = handler;
}

function messageFrom(body: unknown, fallback: string): string {
  const message = (body as { message?: unknown } | null)?.message;
  if (typeof message === 'string' && message) return message;
  if (Array.isArray(message) && typeof message[0] === 'string') {
    return message[0];
  }
  return fallback;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function apiRequest<T = void>(
  path: string,
  { method = 'GET', body, signal }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (!SAFE_METHODS.has(method.toUpperCase())) {
    headers['X-Requested-With'] = 'fetch';
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    // A cancelled request is not a failure: the caller asked for it.
    if ((error as { name?: string } | null)?.name === 'AbortError') throw error;
    throw new ApiError(0, NETWORK_ERROR_MESSAGE);
  }

  const data = await readBody(response);
  if (!response.ok) {
    // A 401 on the login itself means wrong credentials, not an expired session.
    if (response.status === 401 && path !== LOGIN_PATH) onUnauthorized?.();
    throw new ApiError(
      response.status,
      messageFrom(data, `Error ${response.status}`),
    );
  }
  return data as T;
}
