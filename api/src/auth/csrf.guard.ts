import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from './auth.constants';
import { CSRF_HEADER, findCsrfProblem } from './csrf';

/** Global guard: refuses state-changing requests that do not look like they came from our Front. */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const problem = findCsrfProblem(
      {
        method: request.method,
        origin: request.headers.origin,
        requestedWith: request.header(CSRF_HEADER),
      },
      this.config.corsOrigin,
    );
    if (problem) throw new ForbiddenException(problem);
    return true;
  }
}
