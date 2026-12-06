import { HttpException, HttpStatus } from '@nestjs/common';

export const GENERIC_ERROR_MESSAGE =
  'Ocurrió un error inesperado. Indica este identificador a soporte.';

export interface ErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  requestId: string;
  /** Database detail of an unexpected error; never sent in production. */
  detail?: string;
}

export interface ErrorResponse {
  status: number;
  body: ErrorBody;
  /** Set for unexpected errors: what must be logged in full, with the request id. */
  unexpected?: unknown;
}

function reasonPhrase(status: number): string {
  return (
    HttpStatus[status]
      ?.toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ') ?? 'Error'
  );
}

function textOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function fromHttpException(
  exception: HttpException,
  requestId: string,
): ErrorResponse {
  const status = exception.getStatus();
  const response = exception.getResponse();
  const { message, error } = (typeof response === 'object' ? response : {}) as {
    message?: unknown;
    error?: unknown;
  };

  const text =
    typeof response === 'string'
      ? response
      : Array.isArray(message)
        ? (message as string[])
        : (textOf(message) ?? exception.message);

  return {
    status,
    body: {
      statusCode: status,
      message: text,
      error: textOf(error) ?? reasonPhrase(status),
      requestId,
    },
  };
}

function fromUnexpected(
  error: unknown,
  requestId: string,
  production: boolean,
): ErrorResponse {
  const status = HttpStatus.INTERNAL_SERVER_ERROR;
  const body: ErrorBody = {
    statusCode: status,
    message: GENERIC_ERROR_MESSAGE,
    error: reasonPhrase(status),
    requestId,
  };

  if (!production) {
    body.message = error instanceof Error ? error.message : String(error);
    // PostgreSQL errors carry the offending detail (for example the repeated key).
    const detail = textOf((error as { detail?: unknown } | null)?.detail);
    if (detail) body.detail = detail;
  }
  return { status, body, unexpected: error };
}

/**
 * Turns any thrown value into the response every error shares (D-47). The
 * stack trace is never part of the body, and in production neither is the
 * technical message.
 */
export function buildErrorResponse(
  exception: unknown,
  requestId: string,
  production: boolean,
): ErrorResponse {
  return exception instanceof HttpException
    ? fromHttpException(exception, requestId)
    : fromUnexpected(exception, requestId, production);
}
