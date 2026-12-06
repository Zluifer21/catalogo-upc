import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiHeader,
  ApiResponse,
} from '@nestjs/swagger';
import { BEARER_AUTH, COOKIE_AUTH, CSRF_HEADER } from './setup-docs';
import { ErrorResponseDto } from './models';

const ERRORS: Record<number, string> = {
  400: 'Datos inválidos: el cuerpo, un parámetro o un campo no cumple las reglas.',
  401: 'Sin sesión, o la sesión no es válida o expiró.',
  403: 'Sin permiso: la operación requiere el rol `admin`, o falta la cabecera `X-Requested-With`.',
  404: 'El recurso no existe.',
  409: 'Conflicto con un dato existente.',
  429: 'Demasiados intentos; se debe esperar antes de reintentar.',
  503: 'La base de datos no responde.',
};

/** Declares error responses, all with the common error body. */
export function ApiErrors(...statuses: number[]) {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: ERRORS[status],
        type: ErrorResponseDto,
      }),
    ),
  );
}

/** One error response with its own description, where the shared text does not fit. */
export function ApiError(status: number, description: string) {
  return ApiResponse({ status, description, type: ErrorResponseDto });
}

export const CSRF_REFUSED =
  'Petición rechazada por la defensa CSRF: falta la cabecera `X-Requested-With` o el origen no está permitido.';

/** Needs a session: the cookie or the bearer token, either one. */
export function ApiSession() {
  return applyDecorators(
    ApiCookieAuth(COOKIE_AUTH),
    ApiBearerAuth(BEARER_AUTH),
    ApiErrors(401),
  );
}

/** Changes data: asks for the CSRF header, which Swagger UI adds by itself. */
export function ApiChangesData() {
  return ApiHeader({
    name: CSRF_HEADER,
    required: true,
    description:
      'Defensa CSRF: cualquier valor no vacío. La interfaz de Swagger la añade sola.',
    example: 'swagger-ui',
  });
}
