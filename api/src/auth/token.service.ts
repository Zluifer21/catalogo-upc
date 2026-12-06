import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '../users/user.entity';
import { AUTH_CONFIG, JWT_ALGORITHM, type AuthConfig } from './auth.constants';

export interface TokenPayload {
  /** User id. */
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
  jti: string;
}

export interface IssuedToken {
  accessToken: string;
  expiresInSeconds: number;
}

/** Signs and verifies session tokens with the server's own secret. */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async issue(user: { id: string; role: UserRole }): Promise<IssuedToken> {
    const accessToken = await this.jwt.signAsync(
      { role: user.role },
      {
        secret: this.config.jwtSecret,
        algorithm: JWT_ALGORITHM,
        subject: user.id,
        jwtid: randomUUID(),
        expiresIn: this.config.jwtExpiresInSeconds,
      },
    );
    return { accessToken, expiresInSeconds: this.config.jwtExpiresInSeconds };
  }

  /** Returns the payload of a valid token, or null for any invalid one. */
  async verify(token: string): Promise<TokenPayload | null> {
    try {
      // The algorithm is pinned so `alg: none` or another algorithm is refused.
      const payload = await this.jwt.verifyAsync<TokenPayload>(token, {
        secret: this.config.jwtSecret,
        algorithms: [JWT_ALGORITHM],
      });
      return typeof payload.sub === 'string' ? payload : null;
    } catch {
      return null;
    }
  }
}
