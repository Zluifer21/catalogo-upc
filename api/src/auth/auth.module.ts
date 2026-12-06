import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { readAuthConfig } from '../config/auth-env';
import { User } from '../users/user.entity';
import { AUTH_CONFIG, type AuthConfig } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { CredentialsService } from './credentials.service';
import { CsrfGuard } from './csrf.guard';
import { RolesGuard } from './roles.guard';
import { TokenService } from './token.service';

const authConfigProvider = {
  provide: AUTH_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): AuthConfig =>
    readAuthConfig((key) => config.get<string>(key)),
};

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    JwtModule.register({}),
    // Only the login route opts in with @UseGuards(ThrottlerGuard).
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (env: ConfigService) => {
        const config = readAuthConfig((key) => env.get<string>(key));
        return {
          errorMessage:
            'Demasiados intentos de inicio de sesión. Espera un momento antes de reintentar.',
          throttlers: [
            {
              limit: config.loginRateLimit,
              ttl: config.loginRateWindowSeconds * 1000,
            },
          ],
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    authConfigProvider,
    TokenService,
    CredentialsService,
    // Global guards run in this order: CSRF, then the session, then the role.
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AUTH_CONFIG, TokenService],
})
export class AuthModule {}
