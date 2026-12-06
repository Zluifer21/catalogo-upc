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
import {
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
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
import {
  ApiChangesData,
  ApiError,
  ApiErrors,
  ApiSession,
  CSRF_REFUSED,
} from '../docs/decorators';
import { LoginResponseDto, SessionUserDto } from '../docs/models';
import { API_TAGS } from '../docs/setup-docs';

@ApiTags(API_TAGS.auth)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  /** Sets the session cookie and also returns the token, for curl and Postman (D-32). */
  @ApiOperation({
    summary: 'Iniciar sesión',
    description:
      'Verifica las credenciales, guarda la sesión en la cookie `access_token` ' +
      '(HttpOnly) y devuelve además el token. El mensaje de error es el mismo ' +
      'para un usuario inexistente, una contraseña errónea o un usuario dado de baja.',
  })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ type: LoginResponseDto, description: 'Sesión iniciada.' })
  @ApiChangesData()
  @ApiErrors(400)
  @ApiError(
    401,
    'Credenciales inválidas: usuario inexistente, contraseña errónea o usuario dado de baja.',
  )
  @ApiError(403, CSRF_REFUSED)
  @ApiErrors(429)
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
  @ApiOperation({
    summary: 'Cerrar sesión',
    description:
      'Borra la cookie de sesión. Es público para que funcione también con la sesión ya expirada.',
  })
  @ApiNoContentResponse({ description: 'Sesión cerrada.' })
  @ApiChangesData()
  @ApiError(403, CSRF_REFUSED)
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(
      ACCESS_TOKEN_COOKIE,
      sessionCookieOptions(this.config),
    );
  }

  @ApiOperation({
    summary: 'Usuario de la sesión',
    description:
      'Devuelve el correo y el rol vigentes del usuario; el rol se lee de la base de datos en cada petición.',
  })
  @ApiOkResponse({ type: SessionUserDto })
  @ApiSession()
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return { email: user.email, role: user.role };
  }
}
