import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import type { AuthenticatedRequest } from './authenticated-user';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';
import { extractToken } from './extract-token';
import { TokenService } from './token.service';

const NOT_AUTHENTICATED = 'No autenticado';

/**
 * Global guard: every route requires a session unless it is marked @Public().
 * The user is looked up on every request, so deactivating a user or changing
 * their role applies immediately, and the role comes from the database (D-36).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(
      request.headers.authorization,
      request.cookies as Record<string, unknown> | undefined,
    );
    const payload = token ? await this.tokens.verify(token) : null;
    if (!payload) throw new UnauthorizedException(NOT_AUTHENTICATED);

    const user = await this.users.findOne({ where: { id: payload.sub } });
    if (!user?.isActive) throw new UnauthorizedException(NOT_AUTHENTICATED);

    request.user = { id: user.id, email: user.email, role: user.role };
    return true;
  }
}
