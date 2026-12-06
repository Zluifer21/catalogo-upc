import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';

/** Anything else (long, with spaces or control characters) is not trusted. */
const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

/** Reuses the client's id when it is safe to log and echo; otherwise makes one. */
export function resolveRequestId(
  received: string | undefined,
  generate: () => string = randomUUID,
): string {
  return received !== undefined && VALID_REQUEST_ID.test(received)
    ? received
    : generate();
}

/** Gives every request an id and returns it in the response headers. */
export function requestIdMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  response.setHeader(
    REQUEST_ID_HEADER,
    resolveRequestId(request.header(REQUEST_ID_HEADER)),
  );
  next();
}
