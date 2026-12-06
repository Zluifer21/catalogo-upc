const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const CSRF_HEADER = 'x-requested-with';

export interface CsrfRequest {
  method: string;
  origin: string | undefined;
  requestedWith: string | undefined;
}

/**
 * Returns the reason a state-changing request is refused, or null when it passes.
 * Queries never modify data, so they are not checked.
 */
export function findCsrfProblem(
  request: CsrfRequest,
  allowedOrigin: string,
  /** The API's own origin, accepted only while its documentation is published. */
  ownOrigin?: string,
): string | null {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return null;

  if (!request.requestedWith?.trim()) {
    return 'Falta la cabecera X-Requested-With';
  }
  if (
    request.origin !== undefined &&
    request.origin !== allowedOrigin &&
    request.origin !== ownOrigin
  ) {
    return 'Origen no permitido';
  }
  return null;
}
