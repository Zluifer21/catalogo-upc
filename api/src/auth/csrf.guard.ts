import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { exposesApiDocs } from '../common/environment';
import { AUTH_CONFIG, type AuthConfig } from './auth.constants';
import { CSRF_HEADER, findCsrfProblem } from './csrf';

/** Global guard: refuses state-changing requests that do not look like they came from our Front. */
@Injectable()
export class CsrfGuard implements CanActivate {
  /** Read once at startup, like the rest of the configuration. */
  private readonly docsPublished: boolean;

  constructor(
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    env: ConfigService,
  ) {
    this.docsPublished = exposesApiDocs(env.get<string>('NODE_ENV'));
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const problem = findCsrfProblem(
      {
        method: request.method,
        origin: request.headers.origin,
        requestedWith: request.header(CSRF_HEADER),
      },
      this.config.corsOrigin,
      this.docsOrigin(request),
    );
    if (problem) throw new ForbiddenException(problem);
    return true;
  }

  /**
   * Swagger UI is served by the API itself, so its requests carry the API's own
   * origin. That origin is accepted only while the documentation is published:
   * a page on another site can never send it.
   */
  private docsOrigin(request: Request): string | undefined {
    if (!this.docsPublished) return undefined;
    const host = request.get('host');
    return host ? `${request.protocol}://${host}` : undefined;
  }
}
