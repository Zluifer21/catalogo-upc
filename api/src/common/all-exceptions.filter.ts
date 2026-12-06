import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { buildErrorResponse } from './error-response';
import { REQUEST_ID_HEADER } from './request-id';

/** Global filter: every error leaves the API in the same shape, with its request id. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errores');

  constructor(private readonly production: boolean) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const requestId = String(response.getHeader(REQUEST_ID_HEADER) ?? '');

    const { status, body, unexpected } = buildErrorResponse(
      exception,
      requestId,
      this.production,
    );
    if (unexpected !== undefined) {
      const isError = unexpected instanceof Error;
      this.logger.error(
        `[${requestId}] ${isError ? unexpected.message : JSON.stringify(unexpected)}`,
        isError ? unexpected.stack : undefined,
      );
    }
    response.status(status).json(body);
  }
}
