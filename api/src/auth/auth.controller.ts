import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthenticatedUser } from './authenticated-user';
import {
  ACCESS_TOKEN_COOKIE,
  AUTH_CONFIG,
  INVALID_CREDENTIALS_MESSAGE,
  type AuthConfig,
} from './auth.constants';
import { CredentialsService } from './credentials.service';
import { cookieLifetime, sessionCookieOptions } from './cookie-options';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { TokenService } from './token.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  /** Sets the session cookie and also returns the token, for curl and Postman (D-32). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.credentials.verify(body.username, body.password);
    if (!user) throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);

    const { accessToken, expiresInSeconds } = await this.tokens.issue(user);
    response.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
      ...sessionCookieOptions(this.config),
      maxAge: cookieLifetime(expiresInSeconds),
    });
    return { accessToken, user: { email: user.email, role: user.role } };
  }

  /** Public so it also works when the session has already expired. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(
      ACCESS_TOKEN_COOKIE,
      sessionCookieOptions(this.config),
    );
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return { email: user.email, role: user.role };
  }
}
